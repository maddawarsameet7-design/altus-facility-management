"""
Capability-based authorization for Altsan Console (internal staff).
Single source of truth for ROLE_CAPABILITIES and has_capability(user, capability).
"""

from django.utils import timezone

STAFF_ROLE_RANK = {
    'AUDITOR': 10,
    'SALES_SUPPORT': 20,
    'FINANCE': 30,
    'HR_PAYROLL': 40,
    'OPS_MANAGER': 50,
    'TECH_ADMIN': 60,
    'SUPER_ADMIN': 100,
}

ROLE_CAPABILITIES = {
    'SUPER_ADMIN': {
        'workers.view_masked',
        'workers.reveal_pii',
        'workers.view_bank',
        'workers.reveal_bank',
        'workers.edit',
        'contracts.view',
        'contracts.edit',
        'roster.view',
        'roster.edit',
        'system.view',
        'system.edit',
        'staff.view',
        'staff.manage',
        'audit.view_all',
        'audit.view_system',
        'audit.export',
        'payroll.prepare',
        'payroll.approve',
        'invoices.prepare',
        'invoices.approve',
        'break_glass.grant',
        'tasks.view',
        'tasks.create',
        'tasks.manage',
        'tasks.metrics',
        'chat.use',
        'incidents.manage',
        'privacy.manage',
        'org.manage',
        'sop.manage',
        'support.view_as',
        'change_requests.view',
        'change_requests.author',
        'change_requests.approve',
        'change_requests.publish',
        'change_requests.release_record',
    },
    'TECH_ADMIN': {
        'roster.view',
        'system.view',
        'system.edit',
        'staff.view',
        'staff.manage_limited',
        'audit.view_system',
        'tasks.view',
        'tasks.create',
        'tasks.manage',
        'tasks.metrics',
        'chat.use',
        'incidents.manage',
        'change_requests.view',
        'change_requests.author',
        'change_requests.release_record',
    },
    'OPS_MANAGER': {
        'workers.view_masked',
        'workers.edit',
        'contracts.view',
        'roster.view',
        'roster.edit',
        'tasks.view',
        'tasks.create',
        'tasks.manage',
        'tasks.metrics',
        'chat.use',
        'incidents.manage',
        'change_requests.view',
        'change_requests.author',
        'change_requests.release_record',
    },
    'HR_PAYROLL': {
        'workers.view_masked',
        'workers.reveal_pii',
        'workers.view_bank',
        'workers.reveal_bank',
        'workers.edit',
        'roster.view',
        'payroll.prepare',
        'tasks.view',
        'tasks.create',
        'tasks.metrics',
        'chat.use',
        'privacy.manage',
    },
    'FINANCE': {
        'workers.view_bank',
        'workers.reveal_bank',
        'contracts.view',
        'contracts.edit',
        'roster.view',
        'payroll.approve',
        'invoices.prepare',
        'invoices.approve',
        'tasks.view',
        'tasks.create',
        'tasks.metrics',
        'chat.use',
    },
    'SALES_SUPPORT': {
        'workers.view_masked',
        'contracts.view',
        'contracts.edit',
        'roster.view',
        'tasks.view',
        'tasks.create',
        'chat.use',
        'support.view_as',
    },
    'AUDITOR': {
        'workers.view_masked',
        'workers.reveal_pii',
        'workers.view_bank',
        'contracts.view',
        'roster.view',
        'system.view',
        'staff.view',
        'audit.view_all',
        'audit.view_system',
        'audit.export',
        'tasks.view',
        'tasks.metrics',
        'change_requests.view',
    },
}


def get_effective_staff_role(user):
    """
    Resolve a user's effective internal staff_role (including active BreakGlassGrant).
    Returns None for client/worker/supervisor users or disabled staff.
    """
    if not user or not getattr(user, 'is_authenticated', False) or not getattr(user, 'is_active', False):
        return None

    user_role = getattr(user, 'role', '')
    if user_role not in ('STAFF', 'DIRECTOR'):
        return None

    profile = getattr(user, 'staff_profile', None)
    if profile is not None:
        if profile.status != 'ACTIVE':
            return None
        base_role = profile.staff_role
    elif user_role == 'DIRECTOR':
        base_role = 'SUPER_ADMIN'
    else:
        return None

    # Check non-expired, non-revoked BreakGlassGrant
    now = timezone.now()
    active_grant = (
        user.break_glass_grants
        .filter(revoked_at__isnull=True, expires_at__gt=now)
        .order_by('-created_at')
        .first()
    )
    if active_grant:
        if STAFF_ROLE_RANK.get(active_grant.granted_role, 0) > STAFF_ROLE_RANK.get(base_role, 0):
            return active_grant.granted_role

    return base_role


def has_capability(user, capability):
    """
    Central capability check for Altsan Console and delegated permission classes.
    Client roles never pass this check.
    """
    eff_role = get_effective_staff_role(user)
    if not eff_role:
        return False
    return capability in ROLE_CAPABILITIES.get(eff_role, set())


def require_maker_approver(maker_user, approver_user):
    """
    Enforces two-person (maker/approver) separation for sensitive actions
    such as payroll runs, invoice issuance, and bulk exports.
    """
    from rest_framework.exceptions import PermissionDenied

    if maker_user is None or approver_user is None:
        raise PermissionDenied("Both a maker and an approver are required.")
    if str(maker_user.id) == str(approver_user.id):
        raise PermissionDenied("Maker and approver must be two different staff members.")
