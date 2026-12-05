from datetime import timedelta
from io import BytesIO
from PIL import Image
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.db import IntegrityError
from django.db.models import Q
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from .capabilities import get_effective_staff_role, has_capability
from .chat_privacy import resolve_record_cards, scan_and_redact_message
from .models import (
    AuditLog,
    ChannelMember,
    ChatChannel,
    DMReadAccessGrant,
    DeletedChatAudit,
    MessageAttachment,
    MessageReceipt,
    Society,
    StaffChatMessage,
    StaffTask,
)
from .permissions import IsStaffChatEnabled, IsStaffUser, require_capability
from .staff_auth import get_client_ip

User = get_user_model()

ALLOWED_ATTACHMENT_TYPES = {'image/jpeg', 'image/png', 'image/webp', 'application/pdf'}


class StaffChatRateThrottle(UserRateThrottle):
    rate = '30/min'


def _log_chat_event(request, action, object_type='', object_id='', reason='', details=None):
    AuditLog.objects.create(
        actor=request.user,
        action=action,
        category='DATA_ACCESS',
        object_type=object_type,
        object_id=str(object_id) if object_id else '',
        reason=reason,
        ip_address=get_client_ip(request),
        user_agent=(request.META.get('HTTP_USER_AGENT') or '')[:255],
        changes=details or {},
    )


def _has_dm_admin_grant(user, channel):
    now = timezone.now()
    return DMReadAccessGrant.objects.filter(
        channel=channel,
        requested_by=user,
        approved_by_1__isnull=False,
        approved_by_2__isnull=False,
        expires_at__gt=now,
    ).exists()


def _can_read_channel(user, channel):
    if ChannelMember.objects.filter(channel=channel, user=user).exists():
        return True
    if channel.channel_type == 'DM' and _has_dm_admin_grant(user, channel):
        return True
    return False


def _serialize_message(m, user):
    return {
        'id': str(m.id),
        'channel_id': str(m.channel_id),
        'sender_id': str(m.sender_id),
        'sender_username': m.sender.username,
        'body': '' if m.deleted_at else m.body,
        'reply_to_id': str(m.reply_to_id) if m.reply_to_id else None,
        'is_pinned': m.is_pinned,
        'redacted_patterns': m.redacted_patterns,
        'record_cards': [] if m.deleted_at else resolve_record_cards(m.body, user),
        'attachments': [
            {
                'id': str(a.id),
                'content_type': a.content_type,
                'size_bytes': a.size_bytes,
                'scan_status': a.scan_status,
            }
            for a in m.attachments.all()
        ],
        'created_at': m.created_at,
        'edited_at': m.edited_at,
        'deleted_at': m.deleted_at,
    }


class StaffChatChannelListCreateView(APIView):
    permission_classes = [IsStaffChatEnabled, IsStaffUser, require_capability('chat.use')]

    def get(self, request):
        memberships = ChannelMember.objects.select_related('channel').filter(user=request.user)
        results = []
        for mem in memberships:
            ch = mem.channel
            unread_q = StaffChatMessage.objects.filter(channel=ch, deleted_at__isnull=True).exclude(sender=request.user)
            if mem.last_read_at:
                unread_q = unread_q.filter(created_at__gt=mem.last_read_at)
            results.append({
                'id': str(ch.id),
                'channel_type': ch.channel_type,
                'name': ch.name,
                'department': ch.department,
                'is_restricted': ch.is_restricted,
                'legal_hold': ch.legal_hold,
                'muted': mem.muted,
                'unread_count': unread_q.count(),
            })
        return Response({'results': results})

    def post(self, request):
        channel_type = (request.data.get('channel_type') or 'GROUP').strip()
        name = (request.data.get('name') or '').strip()
        if channel_type not in {c[0] for c in ChatChannel.TYPE_CHOICES}:
            return Response({'detail': 'Invalid channel_type.'}, status=status.HTTP_400_BAD_REQUEST)

        if channel_type == 'DM':
            peer = get_object_or_404(User, pk=request.data.get('peer_user_id'))
            if not hasattr(peer, 'staff_profile') or peer.staff_profile.status != 'ACTIVE':
                return Response({'detail': 'DM peer must be an active staff user.'}, status=status.HTTP_400_BAD_REQUEST)
            existing = ChatChannel.objects.filter(channel_type='DM', members__user=request.user).filter(members__user=peer).first()
            if existing:
                return Response({'id': str(existing.id), 'name': existing.name, 'channel_type': 'DM'})
            ch = ChatChannel.objects.create(
                channel_type='DM',
                name=f"dm-{request.user.username}-{peer.username}",
                created_by=request.user,
            )
            ChannelMember.objects.create(channel=ch, user=request.user, role='MEMBER')
            ChannelMember.objects.create(channel=ch, user=peer, role='MEMBER')
            return Response({'id': str(ch.id), 'name': ch.name, 'channel_type': 'DM'}, status=status.HTTP_201_CREATED)

        if not name:
            return Response({'detail': 'name is required.'}, status=status.HTTP_400_BAD_REQUEST)

        society = None
        if request.data.get('society_id'):
            society = get_object_or_404(Society, pk=request.data['society_id'])

        ch = ChatChannel.objects.create(
            channel_type=channel_type,
            name=name[:160],
            department=(request.data.get('department') or '').strip(),
            society=society,
            is_restricted=bool(request.data.get('is_restricted', False)),
            created_by=request.user,
        )
        ChannelMember.objects.create(channel=ch, user=request.user, role='ADMIN')
        for uid in request.data.get('member_ids', []):
            member = User.objects.filter(id=uid, staff_profile__status='ACTIVE').first()
            if member and member.id != request.user.id:
                ChannelMember.objects.get_or_create(channel=ch, user=member, defaults={'role': 'MEMBER'})
        return Response({'id': str(ch.id), 'name': ch.name, 'channel_type': ch.channel_type}, status=status.HTTP_201_CREATED)


class StaffChatMessageListCreateView(APIView):
    permission_classes = [IsStaffChatEnabled, IsStaffUser, require_capability('chat.use')]
    throttle_classes = [StaffChatRateThrottle]

    def get(self, request, channel_id):
        ch = get_object_or_404(ChatChannel, pk=channel_id)
        if not _can_read_channel(request.user, ch):
            return Response({'detail': 'Not a member of this channel.'}, status=status.HTTP_403_FORBIDDEN)
        if ch.channel_type == 'DM' and not ChannelMember.objects.filter(channel=ch, user=request.user).exists():
            _log_chat_event(request, 'STAFF_DM_ADMIN_READ', object_type='ChatChannel', object_id=ch.id)

        qs = StaffChatMessage.objects.select_related('sender').prefetch_related('attachments').filter(channel=ch, deleted_at__isnull=True)
        q = (request.query_params.get('q') or '').strip()
        if q:
            qs = qs.filter(body__icontains=q)
        return Response({'results': [_serialize_message(m, request.user) for m in qs[:100]]})

    def post(self, request, channel_id):
        ch = get_object_or_404(ChatChannel, pk=channel_id)
        if not ChannelMember.objects.filter(channel=ch, user=request.user).exists():
            return Response({'detail': 'Not a member of this channel.'}, status=status.HTTP_403_FORBIDDEN)

        raw_body = (request.data.get('body') or '').strip()
        max_len = getattr(settings, 'STAFF_CHAT_MAX_MESSAGE_LENGTH', 4000)
        if not raw_body or len(raw_body) > max_len:
            return Response({'detail': f'Message body must be 1..{max_len} characters.'}, status=status.HTTP_400_BAD_REQUEST)

        client_uuid = request.data.get('client_uuid')
        if client_uuid:
            existing = StaffChatMessage.objects.filter(sender=request.user, client_uuid=client_uuid).first()
            if existing:
                return Response(_serialize_message(existing, request.user), status=status.HTTP_200_OK)

        redacted_body, patterns = scan_and_redact_message(raw_body)
        reply_to = None
        if request.data.get('reply_to_id'):
            reply_to = StaffChatMessage.objects.filter(id=request.data['reply_to_id'], channel=ch).first()

        try:
            msg = StaffChatMessage.objects.create(
                channel=ch,
                sender=request.user,
                body=redacted_body,
                reply_to=reply_to,
                client_uuid=client_uuid,
                redacted_patterns=patterns,
            )
        except IntegrityError:
            msg = StaffChatMessage.objects.get(sender=request.user, client_uuid=client_uuid)
            return Response(_serialize_message(msg, request.user), status=status.HTTP_200_OK)

        payload = _serialize_message(msg, request.user)
        payload['privacy_warnings'] = patterns
        return Response(payload, status=status.HTTP_201_CREATED)


class StaffChatMessageDetailView(APIView):
    """Edit (within 10 minutes), delete (to DeletedChatAudit), pin, or convert to StaffTask."""
    permission_classes = [IsStaffChatEnabled, IsStaffUser, require_capability('chat.use')]

    def patch(self, request, pk):
        msg = get_object_or_404(StaffChatMessage.objects.select_related('channel'), pk=pk, deleted_at__isnull=True)
        if not ChannelMember.objects.filter(channel=msg.channel, user=request.user).exists():
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)

        if 'is_pinned' in request.data:
            msg.is_pinned = bool(request.data['is_pinned'])
            msg.save(update_fields=['is_pinned'])
            return Response(_serialize_message(msg, request.user))

        if str(msg.sender_id) != str(request.user.id):
            return Response({'detail': 'Only the sender can edit a message.'}, status=status.HTTP_403_FORBIDDEN)
        if timezone.now() - msg.created_at > timedelta(minutes=10):
            return Response({'detail': 'Edit window (10 minutes) has expired.'}, status=status.HTTP_400_BAD_REQUEST)

        new_body = (request.data.get('body') or '').strip()
        if not new_body:
            return Response({'detail': 'body is required.'}, status=status.HTTP_400_BAD_REQUEST)
        redacted, patterns = scan_and_redact_message(new_body)
        history = list(msg.edit_history or [])
        history.append({'previous_body': msg.body, 'edited_at': timezone.now().isoformat()})
        msg.edit_history = history
        msg.body = redacted
        msg.redacted_patterns = patterns
        msg.edited_at = timezone.now()
        msg.save(update_fields=['edit_history', 'body', 'redacted_patterns', 'edited_at'])
        return Response(_serialize_message(msg, request.user))

    def delete(self, request, pk):
        msg = get_object_or_404(StaffChatMessage.objects.select_related('channel'), pk=pk, deleted_at__isnull=True)
        if str(msg.sender_id) != str(request.user.id) and get_effective_staff_role(request.user) != 'SUPER_ADMIN':
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)

        DeletedChatAudit.objects.create(
            original_message_id=msg.id,
            channel=msg.channel,
            sender=msg.sender,
            deleted_by=request.user,
            body_snapshot=msg.body,
        )
        msg.deleted_at = timezone.now()
        msg.save(update_fields=['deleted_at'])
        _log_chat_event(request, 'STAFF_CHAT_MESSAGE_DELETED', object_type='StaffChatMessage', object_id=msg.id)
        return Response({'deleted': True})

    def post(self, request, pk):
        """POST /api/staff/chat/messages/<uuid:pk>/ with action=to_task or mark_read."""
        msg = get_object_or_404(StaffChatMessage.objects.select_related('channel'), pk=pk, deleted_at__isnull=True)
        if not ChannelMember.objects.filter(channel=msg.channel, user=request.user).exists():
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)

        action = request.data.get('action')
        if action == 'mark_read':
            MessageReceipt.objects.update_or_create(message=msg, user=request.user, defaults={'read_at': timezone.now()})
            ChannelMember.objects.filter(channel=msg.channel, user=request.user).update(last_read_at=timezone.now())
            return Response({'read': True})

        if action == 'to_task':
            task = StaffTask.objects.create(
                task_type='FROM_CHAT',
                title=(request.data.get('title') or msg.body[:120] or 'Chat follow-up'),
                description=msg.body,
                priority=request.data.get('priority', 'MEDIUM'),
                source_model='StaffChatMessage',
                source_id=str(msg.id),
                owner_role=request.data.get('owner_role') or get_effective_staff_role(request.user),
                due_at=timezone.now() + timedelta(hours=4),
                created_by=request.user,
            )
            return Response({'task_id': str(task.id)}, status=status.HTTP_201_CREATED)

        return Response({'detail': 'Invalid action.'}, status=status.HTTP_400_BAD_REQUEST)


class StaffChatAttachmentView(APIView):
    permission_classes = [IsStaffChatEnabled, IsStaffUser, require_capability('chat.use')]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request, message_id):
        if not getattr(settings, 'STAFF_CHAT_ATTACHMENTS_ENABLED', False):
            raise Http404("Not found.")
        msg = get_object_or_404(StaffChatMessage.objects.select_related('channel'), pk=message_id, deleted_at__isnull=True)
        if not ChannelMember.objects.filter(channel=msg.channel, user=request.user).exists():
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)

        upload = request.FILES.get('file')
        if not upload:
            return Response({'detail': 'file is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if upload.content_type not in ALLOWED_ATTACHMENT_TYPES:
            return Response({'detail': 'Only JPEG, PNG, WebP images and PDF files are allowed.'}, status=status.HTTP_400_BAD_REQUEST)
        max_bytes = getattr(settings, 'STAFF_CHAT_MAX_ATTACHMENT_BYTES', 5 * 1024 * 1024)
        if upload.size > max_bytes:
            return Response({'detail': f'Attachment exceeds max size ({max_bytes} bytes).'}, status=status.HTTP_400_BAD_REQUEST)

        is_id_doc = str(request.data.get('is_id_document', '')).lower() in ('true', '1', 'yes')
        if is_id_doc and not msg.channel.is_restricted:
            return Response(
                {'detail': 'ID document images are blocked outside restricted HR channels.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        stored_file = upload
        if upload.content_type.startswith('image/'):
            img = Image.open(upload)
            fmt = 'PNG' if upload.content_type == 'image/png' else ('WEBP' if upload.content_type == 'image/webp' else 'JPEG')
            clean_img = Image.new(img.mode, img.size)
            clean_img.putdata(list(img.getdata()))
            buf = BytesIO()
            clean_img.save(buf, format=fmt)
            stored_file = ContentFile(buf.getvalue(), name=f"chat_img.{fmt.lower()}")

        att = MessageAttachment.objects.create(
            message=msg,
            file=stored_file,
            content_type=upload.content_type,
            size_bytes=stored_file.size,
            is_id_document=is_id_doc,
            scan_status='PENDING',
            uploaded_by=request.user,
        )
        return Response({'id': str(att.id), 'scan_status': att.scan_status}, status=status.HTTP_201_CREATED)

    def get(self, request, message_id):
        if not getattr(settings, 'STAFF_CHAT_ATTACHMENTS_ENABLED', False):
            raise Http404("Not found.")
        att = get_object_or_404(MessageAttachment.objects.select_related('message__channel'), pk=message_id)
        if not _can_read_channel(request.user, att.message.channel):
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        if att.scan_status != 'CLEAN':
            return Response(
                {'detail': f'Attachment cannot be downloaded while scan status is {att.scan_status}.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        return FileResponse(att.file.open('rb'), content_type=att.content_type)


class StaffDMAdminAccessView(APIView):
    """Requests or approves time-limited DM audit access (requires reason + 2 SUPER_ADMINs)."""
    permission_classes = [IsStaffChatEnabled, IsStaffUser, require_capability('staff.manage')]

    def post(self, request):
        action = request.data.get('action', 'request')
        if action == 'request':
            ch = get_object_or_404(ChatChannel, pk=request.data.get('channel_id'), channel_type='DM')
            reason = (request.data.get('reason') or '').strip()
            if len(reason) < 10:
                return Response({'detail': 'Reason (>=10 chars) required.'}, status=status.HTTP_400_BAD_REQUEST)
            grant = DMReadAccessGrant.objects.create(
                channel=ch,
                requested_by=request.user,
                reason=reason,
            )
            _log_chat_event(request, 'STAFF_DM_ACCESS_REQUESTED', object_type='DMReadAccessGrant', object_id=grant.id, reason=reason)
            return Response({'id': str(grant.id)}, status=status.HTTP_201_CREATED)

        if action == 'approve':
            grant = get_object_or_404(DMReadAccessGrant, pk=request.data.get('grant_id'))
            if str(request.user.id) == str(grant.requested_by_id):
                return Response({'detail': 'Requester cannot self-approve.'}, status=status.HTTP_403_FORBIDDEN)
            if grant.approved_by_1 is None:
                grant.approved_by_1 = request.user
                grant.save(update_fields=['approved_by_1'])
                _log_chat_event(request, 'STAFF_DM_ACCESS_APPROVED_1', object_type='DMReadAccessGrant', object_id=grant.id)
                return Response({'id': str(grant.id), 'approvals': 1})
            if str(grant.approved_by_1_id) == str(request.user.id):
                return Response({'detail': 'Two distinct SUPER_ADMIN approvers are required.'}, status=status.HTTP_403_FORBIDDEN)
            grant.approved_by_2 = request.user
            grant.expires_at = timezone.now() + timedelta(hours=1)
            grant.save(update_fields=['approved_by_2', 'expires_at'])
            _log_chat_event(request, 'STAFF_DM_ACCESS_APPROVED_2', object_type='DMReadAccessGrant', object_id=grant.id)
            return Response({'id': str(grant.id), 'approvals': 2, 'expires_at': grant.expires_at})

        return Response({'detail': 'Invalid action.'}, status=status.HTTP_400_BAD_REQUEST)

