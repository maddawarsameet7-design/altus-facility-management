import hashlib
from datetime import timedelta
from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import permissions as drf_permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .capabilities import get_effective_staff_role, has_capability
from .change_requests import (
    is_allowlisted_key,
    is_denylisted_key,
    sign_config_bundle,
    validate_change_request_items,
    verify_config_bundle,
)
from .models import (
    ApprovalRequest,
    AuditLog,
    BreakGlassGrant,
    ChangeRequest,
    CodeReleaseRecord,
    ConfigBundle,
    ConfigLoadErrorEvent,
    Notification,
    Shift,
    StaffProfile,
    StaffTask,
)
from .permissions import IsStaffChangeRequestsEnabled, IsStaffUser, require_capability
from .staff_auth import get_client_ip

User = get_user_model()


def _log_cr_event(request, action, target_type, target_id, details=None, reason=''):
    actor = request.user if (request and getattr(request.user, 'is_authenticated', False)) else None
    AuditLog.objects.create(
        actor=actor,
        action=action,
        category='SYSTEM',
        object_type=target_type,
        object_id=str(target_id),
        changes=details or {},
        reason=reason,
        ip_address=get_client_ip(request) if request else None,
        user_agent=(request.META.get('HTTP_USER_AGENT', '')[:255] if request else ''),
    )


def _serialize_cr(cr):
    return {
        'id': str(cr.id),
        'title': cr.title,
        'reason': cr.reason,
        'author_id': str(cr.author_id),
        'author_email': cr.author.email,
        'status': cr.status,
        'risk_tier': cr.risk_tier,
        'items': cr.items,
        'validation_results': cr.validation_results,
        'comments': cr.comments,
        'approvers': cr.approvers,
        'rejection_reason': cr.rejection_reason,
        'is_emergency': cr.is_emergency,
        'break_glass_grant_id': str(cr.break_glass_grant_id) if cr.break_glass_grant_id else None,
        'scheduled_for': cr.scheduled_for.isoformat() if cr.scheduled_for else None,
        'rollout_stage': cr.rollout_stage,
        'rollout_target': cr.rollout_target,
        'bundle_version': cr.bundle.version if cr.bundle_id else None,
        'created_at': cr.created_at.isoformat(),
        'updated_at': cr.updated_at.isoformat(),
        'published_at': cr.published_at.isoformat() if cr.published_at else None,
    }


def _serialize_bundle(bundle):
    return {
        'id': str(bundle.id),
        'version': bundle.version,
        'payload': bundle.payload,
        'payload_hash': bundle.payload_hash,
        'signature': bundle.signature,
        'rollout_stage': bundle.rollout_stage,
        'rollout_target': bundle.rollout_target,
        'is_active': bundle.is_active,
        'published_by': bundle.published_by.email if bundle.published_by_id else None,
        'published_at': bundle.published_at.isoformat(),
        'rolled_back_from_version': bundle.rolled_back_from.version if bundle.rolled_back_from_id else None,
    }


def _build_merged_payload(base_payload, items):
    merged = dict(base_payload or {})
    for item in items or []:
        key = item.get('key')
        if key and is_allowlisted_key(key) and not is_denylisted_key(key):
            merged[key] = item.get('after')
    return merged


def _publish_bundle_atomic(cr, actor, request=None):
    with transaction.atomic():
        current = ConfigBundle.objects.select_for_update().filter(is_active=True).order_by('-version').first()
        next_version = (ConfigBundle.objects.order_by('-version').values_list('version', flat=True).first() or 0) + 1
        base_payload = current.payload if current else {}
        new_payload = _build_merged_payload(base_payload, cr.items)
        payload_hash, signature = sign_config_bundle(
            next_version, new_payload, cr.rollout_stage, cr.rollout_target or {}
        )
        ConfigBundle.objects.filter(is_active=True).update(is_active=False)
        bundle = ConfigBundle.objects.create(
            version=next_version,
            payload=new_payload,
            payload_hash=payload_hash,
            signature=signature,
            rollout_stage=cr.rollout_stage,
            rollout_target=cr.rollout_target or {},
            is_active=True,
            published_by=actor,
            published_at=timezone.now(),
        )
        cr.bundle = bundle
        cr.status = 'PUBLISHED'
        cr.published_at = bundle.published_at
        cr.save(update_fields=['bundle', 'status', 'published_at', 'updated_at'])
    _log_cr_event(
        request,
        'CHANGE_REQUEST_PUBLISHED',
        'ChangeRequest',
        cr.id,
        details={'version': bundle.version, 'rollout_stage': bundle.rollout_stage, 'emergency': cr.is_emergency},
        reason=cr.reason,
    )
    return bundle


def _rollback_to_previous_bundle(actor, reason, request=None, target_version=None):
    with transaction.atomic():
        active = ConfigBundle.objects.select_for_update().filter(is_active=True).order_by('-version').first()
        if not active:
            return None
        if target_version is not None:
            previous = ConfigBundle.objects.filter(version=target_version).first()
        else:
            previous = ConfigBundle.objects.filter(version__lt=active.version).order_by('-version').first()
        if not previous:
            return None
        next_version = (ConfigBundle.objects.order_by('-version').values_list('version', flat=True).first() or 0) + 1
        payload_hash, signature = sign_config_bundle(
            next_version, previous.payload, previous.rollout_stage, previous.rollout_target or {}
        )
        ConfigBundle.objects.filter(is_active=True).update(is_active=False)
        restored = ConfigBundle.objects.create(
            version=next_version,
            payload=previous.payload,
            payload_hash=payload_hash,
            signature=signature,
            rollout_stage=previous.rollout_stage,
            rollout_target=previous.rollout_target or {},
            is_active=True,
            published_by=actor,
            published_at=timezone.now(),
            rolled_back_from=active,
        )
        ChangeRequest.objects.filter(bundle=active).update(status='ROLLED_BACK')
    _log_cr_event(
        request,
        'CONFIG_BUNDLE_ROLLED_BACK',
        'ConfigBundle',
        restored.id,
        details={'from_version': active.version, 'restored_from_version': previous.version, 'new_version': restored.version},
        reason=reason,
    )
    return restored


def _is_within_shift_hours(dt_utc):
    local_dt = timezone.localtime(dt_utc)
    local_t = local_dt.time()
    for shift in Shift.objects.all()[:50]:
        start, end = shift.start_time, shift.end_time
        if start <= end:
            if start <= local_t <= end:
                return True
        else:
            if local_t >= start or local_t <= end:
                return True
    # Fallback default active operational window: 06:00-22:00 IST
    return 6 <= local_dt.hour < 22


class StaffChangeRequestListCreateView(APIView):
    permission_classes = [IsStaffChangeRequestsEnabled, IsStaffUser, require_capability('change_requests.view')]

    def get(self, request):
        qs = ChangeRequest.objects.select_related('author', 'bundle').all()
        st = request.query_params.get('status')
        if st:
            qs = qs.filter(status=st)
        risk = request.query_params.get('risk_tier')
        if risk:
            qs = qs.filter(risk_tier=risk)
        return Response({'results': [_serialize_cr(cr) for cr in qs[:100]]})

    def post(self, request):
        if not has_capability(request.user, 'change_requests.author'):
            return Response({'detail': 'Missing change_requests.author capability.'}, status=status.HTTP_403_FORBIDDEN)
        title = (request.data.get('title') or '').strip()
        reason = (request.data.get('reason') or '').strip()
        risk_tier = (request.data.get('risk_tier') or 'LOW').upper()
        items = request.data.get('items') or []
        rollout_stage = (request.data.get('rollout_stage') or 'ALL').upper()
        rollout_target = request.data.get('rollout_target') or {}

        if not title or not reason:
            return Response({'detail': 'title and reason are required.'}, status=status.HTTP_400_BAD_REQUEST)
        if risk_tier not in ('LOW', 'MEDIUM', 'HIGH'):
            return Response({'detail': 'Invalid risk_tier.'}, status=status.HTTP_400_BAD_REQUEST)
        if rollout_stage not in ('CLIENT_TYPE', 'SINGLE_CLIENT', 'ALL'):
            return Response({'detail': 'Invalid rollout_stage.'}, status=status.HTTP_400_BAD_REQUEST)

        # Reject denylisted keys immediately on creation as well as validation
        for item in items if isinstance(items, list) else []:
            key = str((item or {}).get('key', '')).strip()
            if is_denylisted_key(key) or not is_allowlisted_key(key):
                return Response(
                    {'detail': f'Key "{key}" is denylisted or outside the configuration allowlist.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        cr = ChangeRequest.objects.create(
            title=title,
            reason=reason,
            author=request.user,
            status='DRAFT',
            risk_tier=risk_tier,
            items=items,
            rollout_stage=rollout_stage,
            rollout_target=rollout_target,
        )
        _log_cr_event(request, 'CHANGE_REQUEST_CREATED', 'ChangeRequest', cr.id, details={'title': title, 'risk_tier': risk_tier}, reason=reason)
        return Response(_serialize_cr(cr), status=status.HTTP_201_CREATED)


class StaffChangeRequestActionView(APIView):
    permission_classes = [IsStaffChangeRequestsEnabled, IsStaffUser, require_capability('change_requests.view')]

    def get(self, request, pk):
        cr = get_object_or_404(ChangeRequest.objects.select_related('author', 'bundle'), pk=pk)
        return Response(_serialize_cr(cr))

    def post(self, request, pk):
        cr = get_object_or_404(ChangeRequest.objects.select_related('author', 'bundle'), pk=pk)
        action = (request.data.get('action') or '').strip().lower()

        if action == 'comment':
            text = (request.data.get('text') or '').strip()
            if not text:
                return Response({'detail': 'Comment text required.'}, status=status.HTTP_400_BAD_REQUEST)
            comments = list(cr.comments or [])
            comments.append({
                'author_id': str(request.user.id),
                'author_email': request.user.email,
                'text': text[:1000],
                'at': timezone.now().isoformat(),
            })
            cr.comments = comments
            cr.save(update_fields=['comments', 'updated_at'])
            _log_cr_event(request, 'CHANGE_REQUEST_COMMENTED', 'ChangeRequest', cr.id)
            return Response(_serialize_cr(cr))

        if action == 'validate':
            if not has_capability(request.user, 'change_requests.author'):
                return Response({'detail': 'Missing change_requests.author capability.'}, status=status.HTTP_403_FORBIDDEN)
            cr.status = 'VALIDATING'
            cr.save(update_fields=['status', 'updated_at'])
            results = validate_change_request_items(cr.items)
            cr.validation_results = results
            cr.status = 'READY' if results['valid'] else 'DRAFT'
            cr.save(update_fields=['validation_results', 'status', 'updated_at'])
            _log_cr_event(request, 'CHANGE_REQUEST_VALIDATED', 'ChangeRequest', cr.id, details={'valid': results['valid']})
            if not results['valid']:
                return Response(_serialize_cr(cr), status=status.HTTP_400_BAD_REQUEST)
            return Response(_serialize_cr(cr))

        if action == 'submit':
            if not has_capability(request.user, 'change_requests.author'):
                return Response({'detail': 'Missing change_requests.author capability.'}, status=status.HTTP_403_FORBIDDEN)
            results = validate_change_request_items(cr.items)
            cr.validation_results = results
            if not results['valid']:
                cr.status = 'DRAFT'
                cr.save(update_fields=['validation_results', 'status', 'updated_at'])
                return Response({'detail': 'Validation failed.', 'validation_results': results}, status=status.HTTP_400_BAD_REQUEST)
            cr.status = 'SUBMITTED'
            cr.save(update_fields=['validation_results', 'status', 'updated_at'])
            ApprovalRequest.objects.create(
                approval_type='CHANGE_REQUEST',
                target_model='ChangeRequest',
                target_id=str(cr.id),
                payload={'title': cr.title, 'risk_tier': cr.risk_tier},
                reason=cr.reason,
                requested_by=request.user,
            )
            super_admins = User.objects.filter(staff_profile__staff_role='SUPER_ADMIN', staff_profile__status='ACTIVE', is_active=True)
            for sa in super_admins:
                Notification.objects.create(
                    society=None,
                    recipient=sa,
                    notification_type='CHANGE_REQUEST',
                    title='Change Request Awaiting Approval',
                    body=f'{cr.title} ({cr.risk_tier} risk) submitted by {cr.author.email}.',
                    related_model='ChangeRequest',
                )
            _log_cr_event(request, 'CHANGE_REQUEST_SUBMITTED', 'ChangeRequest', cr.id, details={'risk_tier': cr.risk_tier})
            return Response(_serialize_cr(cr))

        if action == 'approve':
            if not has_capability(request.user, 'change_requests.approve') or get_effective_staff_role(request.user) != 'SUPER_ADMIN':
                return Response({'detail': 'Only an active SUPER_ADMIN can approve change requests.'}, status=status.HTTP_403_FORBIDDEN)
            if cr.author_id == request.user.id:
                return Response({'detail': 'Author cannot approve their own change request.'}, status=status.HTTP_400_BAD_REQUEST)
            if cr.status != 'SUBMITTED':
                return Response({'detail': 'Change request must be SUBMITTED before approval.'}, status=status.HTTP_400_BAD_REQUEST)
            approvers = list(cr.approvers or [])
            uid = str(request.user.id)
            if any(a.get('user_id') == uid for a in approvers):
                return Response({'detail': 'You have already approved this change request.'}, status=status.HTTP_400_BAD_REQUEST)
            approvers.append({'user_id': uid, 'email': request.user.email, 'approved_at': timezone.now().isoformat()})
            cr.approvers = approvers
            required = 2 if cr.risk_tier == 'HIGH' else 1
            if len(approvers) >= required:
                cr.status = 'APPROVED'
            cr.save(update_fields=['approvers', 'status', 'updated_at'])
            _log_cr_event(request, 'CHANGE_REQUEST_APPROVED', 'ChangeRequest', cr.id, details={'approvers_count': len(approvers), 'required': required})
            return Response(_serialize_cr(cr))

        if action == 'reject':
            if not has_capability(request.user, 'change_requests.approve'):
                return Response({'detail': 'Missing change_requests.approve capability.'}, status=status.HTTP_403_FORBIDDEN)
            reason = (request.data.get('reason') or '').strip()
            if not reason:
                return Response({'detail': 'Rejection reason is required.'}, status=status.HTTP_400_BAD_REQUEST)
            cr.status = 'REJECTED'
            cr.rejected_by = request.user
            cr.rejection_reason = reason
            cr.save(update_fields=['status', 'rejected_by', 'rejection_reason', 'updated_at'])
            _log_cr_event(request, 'CHANGE_REQUEST_REJECTED', 'ChangeRequest', cr.id, reason=reason)
            return Response(_serialize_cr(cr))

        if action == 'schedule':
            if not has_capability(request.user, 'change_requests.publish'):
                return Response({'detail': 'Missing change_requests.publish capability.'}, status=status.HTTP_403_FORBIDDEN)
            if cr.status != 'APPROVED':
                return Response({'detail': 'Change request must be APPROVED before scheduling.'}, status=status.HTTP_400_BAD_REQUEST)
            dt = parse_datetime(request.data.get('scheduled_for') or '')
            if not dt:
                return Response({'detail': 'Valid ISO scheduled_for timestamp is required.'}, status=status.HTTP_400_BAD_REQUEST)
            if timezone.is_naive(dt):
                dt = timezone.make_aware(dt, timezone.get_current_timezone())
            if _is_within_shift_hours(dt) and not request.data.get('allow_in_shift'):
                return Response({'detail': 'Scheduled time falls inside active shift hours; choose an off-shift window.'}, status=status.HTTP_400_BAD_REQUEST)
            cr.scheduled_for = dt
            cr.status = 'SCHEDULED'
            cr.save(update_fields=['scheduled_for', 'status', 'updated_at'])
            _log_cr_event(request, 'CHANGE_REQUEST_SCHEDULED', 'ChangeRequest', cr.id, details={'scheduled_for': dt.isoformat()})
            return Response(_serialize_cr(cr))

        if action == 'publish':
            if not has_capability(request.user, 'change_requests.publish'):
                return Response({'detail': 'Missing change_requests.publish capability.'}, status=status.HTTP_403_FORBIDDEN)
            if cr.status not in ('APPROVED', 'SCHEDULED'):
                return Response({'detail': 'Change request must be APPROVED or SCHEDULED to publish.'}, status=status.HTTP_400_BAD_REQUEST)
            _publish_bundle_atomic(cr, request.user, request=request)
            return Response(_serialize_cr(cr))

        if action == 'emergency_publish':
            reason = (request.data.get('reason') or '').strip()
            if not reason:
                return Response({'detail': 'Emergency break-glass reason is required.'}, status=status.HTTP_400_BAD_REQUEST)
            grant = BreakGlassGrant.objects.filter(
                grantee=request.user, revoked_at__isnull=True, expires_at__gt=timezone.now()
            ).first()
            if not grant:
                return Response({'detail': 'Active BreakGlassGrant required for emergency publish.'}, status=status.HTTP_403_FORBIDDEN)
            results = validate_change_request_items(cr.items)
            if not results['valid']:
                return Response({'detail': 'Validation failed; even emergency changes must pass safety scans.', 'validation_results': results}, status=status.HTTP_400_BAD_REQUEST)
            cr.is_emergency = True
            cr.break_glass_grant = grant
            cr.validation_results = results
            cr.save(update_fields=['is_emergency', 'break_glass_grant', 'validation_results', 'updated_at'])
            bundle = _publish_bundle_atomic(cr, request.user, request=request)
            StaffTask.objects.create(
                task_type='CHANGE_POST_REVIEW',
                title=f'Post-Review Emergency Change: {cr.title}',
                description=f'Emergency break-glass change published (bundle v{bundle.version}). Reason: {reason}',
                priority='CRITICAL',
                source_model='ChangeRequest',
                source_id=str(cr.id),
                dedupe_key=f'change_post_review:{cr.id}',
                owner_role='SUPER_ADMIN',
                sla_minutes=120,
                due_at=timezone.now() + timedelta(hours=2),
                created_by=request.user,
            )
            _log_cr_event(request, 'CHANGE_REQUEST_EMERGENCY_PUBLISHED', 'ChangeRequest', cr.id, details={'bundle_version': bundle.version}, reason=reason)
            return Response(_serialize_cr(cr))

        if action == 'rollback':
            if not has_capability(request.user, 'change_requests.publish'):
                return Response({'detail': 'Missing change_requests.publish capability.'}, status=status.HTTP_403_FORBIDDEN)
            reason = (request.data.get('reason') or 'Manual rollback').strip()
            restored = _rollback_to_previous_bundle(request.user, reason=reason, request=request)
            if not restored:
                return Response({'detail': 'No previous bundle available to roll back to.'}, status=status.HTTP_400_BAD_REQUEST)
            cr.refresh_from_db()
            return Response({'change_request': _serialize_cr(cr), 'restored_bundle': _serialize_bundle(restored)})

        return Response({'detail': 'Unsupported action.'}, status=status.HTTP_400_BAD_REQUEST)


class StaffChangeRequestPreviewView(APIView):
    """Staff-only draft preview overlay visible strictly to the author and SUPER_ADMIN reviewers."""
    permission_classes = [IsStaffChangeRequestsEnabled, IsStaffUser, require_capability('change_requests.view')]

    def get(self, request, pk):
        cr = get_object_or_404(ChangeRequest, pk=pk)
        role = get_effective_staff_role(request.user)
        if cr.author_id != request.user.id and role != 'SUPER_ADMIN':
            return Response({'detail': 'Preview is restricted to the author and SUPER_ADMIN approvers.'}, status=status.HTTP_403_FORBIDDEN)
        active = ConfigBundle.objects.filter(is_active=True).order_by('-version').first()
        overlay = _build_merged_payload(active.payload if active else {}, cr.items)
        _log_cr_event(request, 'CHANGE_REQUEST_PREVIEWED', 'ChangeRequest', cr.id)
        return Response({
            'preview': True,
            'change_request_id': str(cr.id),
            'base_version': active.version if active else 0,
            'payload': overlay,
        })


class StaffConfigBundleListView(APIView):
    permission_classes = [IsStaffChangeRequestsEnabled, IsStaffUser, require_capability('change_requests.view')]

    def get(self, request):
        bundles = ConfigBundle.objects.select_related('published_by', 'rolled_back_from').all()[:30]
        return Response({'results': [_serialize_bundle(b) for b in bundles]})

    def post(self, request):
        if not has_capability(request.user, 'change_requests.publish'):
            return Response({'detail': 'Missing change_requests.publish capability.'}, status=status.HTTP_403_FORBIDDEN)
        target_version = request.data.get('target_version')
        reason = (request.data.get('reason') or 'Console bundle rollback').strip()
        restored = _rollback_to_previous_bundle(request.user, reason=reason, request=request, target_version=target_version)
        if not restored:
            return Response({'detail': 'No target bundle available to roll back to.'}, status=status.HTTP_400_BAD_REQUEST)
        return Response(_serialize_bundle(restored))


class StaffCodeReleaseRecordView(APIView):
    permission_classes = [IsStaffChangeRequestsEnabled, IsStaffUser, require_capability('change_requests.release_record')]

    def get(self, request):
        records = CodeReleaseRecord.objects.select_related('author', 'approved_by').all()[:50]
        return Response({
            'results': [
                {
                    'id': str(r.id),
                    'pr_number': r.pr_number,
                    'pr_url': r.pr_url,
                    'commit_sha': r.commit_sha,
                    'ci_status': r.ci_status,
                    'ci_url': r.ci_url,
                    'summary': r.summary,
                    'author_email': r.author.email,
                    'approved_by_email': r.approved_by.email if r.approved_by_id else None,
                    'status': r.status,
                    'created_at': r.created_at.isoformat(),
                    'approved_at': r.approved_at.isoformat() if r.approved_at else None,
                }
                for r in records
            ]
        })

    def post(self, request):
        action = (request.data.get('action') or 'create').lower()
        if action == 'approve':
            if get_effective_staff_role(request.user) != 'SUPER_ADMIN':
                return Response({'detail': 'Only SUPER_ADMIN can approve release records.'}, status=status.HTTP_403_FORBIDDEN)
            rec = get_object_or_404(CodeReleaseRecord, pk=request.data.get('id'))
            if rec.author_id == request.user.id:
                return Response({'detail': 'Author cannot approve their own release record.'}, status=status.HTTP_400_BAD_REQUEST)
            if rec.ci_status != 'PASSED':
                return Response({'detail': 'CI must PASSED before release approval.'}, status=status.HTTP_400_BAD_REQUEST)
            rec.approved_by = request.user
            rec.approved_at = timezone.now()
            rec.status = 'APPROVED'
            rec.save(update_fields=['approved_by', 'approved_at', 'status'])
            _log_cr_event(request, 'CODE_RELEASE_APPROVED', 'CodeReleaseRecord', rec.id, details={'pr_number': rec.pr_number})
            return Response({'status': rec.status, 'id': str(rec.id)})

        pr_url = (request.data.get('pr_url') or '').strip()
        if not pr_url.startswith('https://github.com/'):
            return Response({'detail': 'pr_url must be a valid https://github.com/ PR URL.'}, status=status.HTTP_400_BAD_REQUEST)
        rec = CodeReleaseRecord.objects.create(
            pr_number=int(request.data.get('pr_number') or 0),
            pr_url=pr_url,
            commit_sha=(request.data.get('commit_sha') or '')[:40],
            ci_status=(request.data.get('ci_status') or 'PENDING').upper(),
            ci_url=(request.data.get('ci_url') or '')[:300],
            summary=(request.data.get('summary') or '').strip(),
            author=request.user,
        )
        _log_cr_event(request, 'CODE_RELEASE_RECORDED', 'CodeReleaseRecord', rec.id, details={'pr_number': rec.pr_number})
        return Response({'id': str(rec.id), 'status': rec.status}, status=status.HTTP_201_CREATED)


class PublicConfigBundleView(APIView):
    """Serves signed active ConfigBundle to client apps (baseline empty when flag is off)."""
    permission_classes = [drf_permissions.AllowAny]

    def get(self, request):
        if not getattr(settings, 'STAFF_CHANGE_REQUESTS_ENABLED', False):
            return Response({'version': 0, 'payload': {}, 'signed': False})
        bundle = ConfigBundle.objects.filter(is_active=True).order_by('-version').first()
        if not bundle:
            return Response({'version': 0, 'payload': {}, 'signed': False})

        client_type = (request.query_params.get('client_type') or '').upper()
        society_id = request.query_params.get('society_id') or ''
        applies = True
        if bundle.rollout_stage == 'CLIENT_TYPE':
            applies = client_type == (bundle.rollout_target or {}).get('client_type', '')
        elif bundle.rollout_stage == 'SINGLE_CLIENT':
            applies = society_id == str((bundle.rollout_target or {}).get('society_id', ''))

        if not applies:
            fallback = ConfigBundle.objects.filter(rollout_stage='ALL', version__lt=bundle.version).order_by('-version').first()
            if not fallback:
                return Response({'version': 0, 'payload': {}, 'signed': False})
            bundle = fallback

        data = _serialize_bundle(bundle)
        data['verified'] = verify_config_bundle(data)
        return Response(data)


class ConfigLoadErrorReportView(APIView):
    """Receives client config load errors; creates StaffTask on spike and auto-rolls back if enabled."""
    permission_classes = [drf_permissions.AllowAny]

    def post(self, request):
        if not getattr(settings, 'STAFF_CHANGE_REQUESTS_ENABLED', False):
            return Response({'status': 'ignored'}, status=status.HTTP_200_OK)
        raw_detail = str(request.data.get('error_code') or 'CONFIG_LOAD_ERROR')[:64]
        detail_hash = hashlib.sha256(str(request.data.get('detail', '')).encode('utf-8')).hexdigest()
        event = ConfigLoadErrorEvent.objects.create(
            bundle_version=request.data.get('bundle_version'),
            client_app=str(request.data.get('client_app') or 'frontend-web')[:32],
            error_code=raw_detail,
            detail_hash=detail_hash,
        )
        window_start = timezone.now() - timedelta(minutes=15)
        recent_count = ConfigLoadErrorEvent.objects.filter(created_at__gte=window_start).count()
        threshold = int(getattr(settings, 'CONFIG_ERROR_SPIKE_THRESHOLD', 10))
        auto_rolled_back = False
        if recent_count >= threshold:
            StaffTask.objects.get_or_create(
                dedupe_key=f'config_error_spike:{event.bundle_version or 0}',
                status='OPEN',
                defaults={
                    'task_type': 'CONFIG_ERROR_SPIKE',
                    'title': f'Config bundle error spike ({recent_count} errors in 15m)',
                    'description': f'Client error spike detected for bundle v{event.bundle_version}.',
                    'priority': 'CRITICAL',
                    'owner_role': 'TECH_ADMIN',
                    'sla_minutes': 30,
                    'due_at': timezone.now() + timedelta(minutes=30),
                },
            )
            if getattr(settings, 'STAFF_CHANGE_AUTO_ROLLBACK_ENABLED', False):
                restored = _rollback_to_previous_bundle(
                    actor=None,
                    reason=f'Automatic rollback after {recent_count} config load errors in 15 minutes',
                    request=request,
                )
                auto_rolled_back = restored is not None
        return Response({'recorded': True, 'recent_count': recent_count, 'auto_rolled_back': auto_rolled_back}, status=status.HTTP_201_CREATED)

