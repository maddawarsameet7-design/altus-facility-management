"""
Server-driven login routing & client workspace context APIs.
"""
from django.conf import settings
from rest_framework import permissions as drf_permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Membership, UserPreference


def compute_enabled_modules(society):
    """Compute server-authoritative enabled modules from feature flags and client status."""
    if not society or society.contract_status == 'SUSPENDED':
        return []
    ct = (society.client_type or 'SOCIETY').upper()
    if ct == 'SOCIETY':
        return ['society_portal', 'billing', 'tickets', 'roster']
    if ct in ('RESTAURANT', 'HOTEL'):
        if getattr(settings, 'HOSPITALITY_POS_ENABLED', False):
            return ['pos']
        return []
    if ct in ('HOSPITAL', 'OFFICE'):
        return ['org_portal', 'billing', 'tickets', 'roster']
    return []


def compute_home_route(client_type, roles, enabled_modules):
    """
    Pure routing function mapping (client_type, roles, enabled_modules) -> home_route.
    """
    ct = (client_type or 'SOCIETY').upper()
    role_set = {str(r).upper() for r in (roles or []) if r}
    mod_set = set(enabled_modules or [])

    if ct in ('RESTAURANT', 'HOTEL'):
        if 'pos' not in mod_set:
            return '/not-available?reason=module_disabled'
        if 'KITCHEN' in role_set:
            return '/pos/kds'
        if role_set & {'CASHIER', 'CLIENT_ADMIN', 'CHAIRMAN', 'SUPERVISOR', 'BILLING_CONTACT', 'SITE_MANAGER'}:
            return '/pos'
        return '/not-available?reason=portal_unbuilt'

    if ct in ('HOSPITAL', 'OFFICE'):
        if 'org_portal' in mod_set:
            return '/org'
        return '/not-available?reason=portal_unbuilt'

    if ct == 'SOCIETY':
        if role_set & {'CHAIRMAN', 'CLIENT_ADMIN'}:
            return '/chairman'
        if 'SUPERVISOR' in role_set:
            return '/supervisor'
        if 'BILLING_CONTACT' in role_set:
            return '/billing'
        if 'AUDITOR' in role_set:
            return '/auditor'
        if 'SITE_MANAGER' in role_set:
            return '/board'
        return '/'

    return '/not-available?reason=portal_unbuilt'


def compute_allowed_routes(client_type, roles, enabled_modules):
    """Return convenience route allowlist for frontend route guards (never authoritative)."""
    home = compute_home_route(client_type, roles, enabled_modules)
    if home.startswith('/not-available'):
        return ['/not-available']
    ct = (client_type or 'SOCIETY').upper()
    role_set = {str(r).upper() for r in (roles or []) if r}
    mod_set = set(enabled_modules or [])

    if ct in ('RESTAURANT', 'HOTEL'):
        if 'KITCHEN' in role_set:
            return ['/pos/kds', '/not-available']
        if 'pos' in mod_set:
            return ['/pos', '/pos/kds', '/not-available']
        return ['/not-available']

    if ct in ('HOSPITAL', 'OFFICE'):
        if 'org_portal' not in mod_set:
            return ['/not-available']
        routes = {'/org', '/board', '/tickets', '/book', '/not-available'}
        if role_set & {'CHAIRMAN', 'CLIENT_ADMIN', 'SITE_MANAGER'}:
            routes.update({'/chairman', '/billing', '/supervisor', '/auditor'})
        elif 'SUPERVISOR' in role_set:
            routes.add('/supervisor')
        elif 'BILLING_CONTACT' in role_set:
            routes.add('/billing')
        elif 'AUDITOR' in role_set:
            routes.add('/auditor')
        return sorted(routes)

    if ct == 'SOCIETY':
        routes = {'/', '/tickets', '/book', '/not-available'}
        if role_set & {'CHAIRMAN', 'CLIENT_ADMIN'}:
            routes.update({'/chairman', '/board', '/billing', '/supervisor', '/admin/verification', '/admin/analytics', '/tracking'})
        if 'SUPERVISOR' in role_set:
            routes.update({'/supervisor', '/board', '/tracking'})
        if 'BILLING_CONTACT' in role_set:
            routes.add('/billing')
        if 'AUDITOR' in role_set:
            routes.add('/auditor')
        if 'SITE_MANAGER' in role_set:
            routes.update({'/board', '/supervisor'})
        return sorted(routes)

    return ['/not-available']


def build_user_context_payload(user):
    memberships_qs = (
        Membership.objects.filter(user=user, is_active=True)
        .exclude(society__contract_status='SUSPENDED')
        .select_related('society')
        .order_by('society__name')
    )
    memberships = []
    active_ids = set()
    for m in memberships_qs:
        soc = m.society
        sid = str(soc.id)
        active_ids.add(sid)
        mods = compute_enabled_modules(soc)
        roles = [m.role]
        memberships.append({
            'client_id': sid,
            'name': soc.name,
            'client_type': soc.client_type,
            'contract_status': soc.contract_status,
            'roles': roles,
            'enabled_modules': mods,
            'home_route': compute_home_route(soc.client_type, roles, mods),
            'allowed_routes': compute_allowed_routes(soc.client_type, roles, mods),
        })

    pref = UserPreference.objects.filter(user=user).first()
    default_client_id = None
    if pref and pref.last_used_client_id and str(pref.last_used_client_id) in active_ids:
        default_client_id = str(pref.last_used_client_id)
    elif memberships:
        default_client_id = memberships[0]['client_id']

    return {
        'user': {
            'id': str(user.id),
            'username': user.username,
            'email': user.email,
            'role': user.role,
        },
        'memberships': memberships,
        'default_client_id': default_client_id,
    }


def _check_client_user_portal(user):
    role = getattr(user, 'role', '')
    if role in ('STAFF', 'DIRECTOR'):
        return Response(
            {
                'detail': 'Internal staff must sign in at the Altsan Console.',
                'portal': 'console',
                'console_url': 'https://console.altsan.com',
            },
            status=status.HTTP_403_FORBIDDEN,
        )
    if role == 'WORKER':
        return Response(
            {
                'detail': 'Facility workers must use the Altsan Worker mobile app.',
                'portal': 'worker_app',
            },
            status=status.HTTP_403_FORBIDDEN,
        )
    return None


class AuthContextView(APIView):
    permission_classes = [drf_permissions.IsAuthenticated]

    def get(self, request):
        blocked = _check_client_user_portal(request.user)
        if blocked:
            return blocked
        return Response(build_user_context_payload(request.user))


class AuthContextSelectView(APIView):
    permission_classes = [drf_permissions.IsAuthenticated]

    def post(self, request):
        blocked = _check_client_user_portal(request.user)
        if blocked:
            return blocked
        client_id = str(request.data.get('client_id') or '').strip()
        if not client_id:
            return Response({'detail': 'client_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
        membership = (
            Membership.objects.filter(user=request.user, society_id=client_id, is_active=True)
            .exclude(society__contract_status='SUSPENDED')
            .select_related('society')
            .first()
        )
        if not membership:
            return Response({'detail': 'Client workspace not found.'}, status=status.HTTP_404_NOT_FOUND)
        UserPreference.objects.update_or_create(
            user=request.user,
            defaults={'last_used_client': membership.society},
        )
        payload = build_user_context_payload(request.user)
        payload['selected_client_id'] = str(membership.society_id)
        return Response(payload)
