"""
RBAC Permission Classes for Altus Platform
============================================
Roles (defined on User.role):
  MEMBER      — Society resident. Can create/view their own service requests & pay.
  CHAIRMAN    — Society head. Same as MEMBER + can view all requests in their society.
  WORKER      — Field staff. Can view assigned jobs, clock in/out, update location.
  SUPERVISOR  — Altus ops staff. Can assign workers, update request status, view all records.
  DIRECTOR    — Platform admin. Full access: pricing, analytics, worker verification, all data.

Permission classes are composable via DRF's standard `|` and `&` operators.
"""

from django.conf import settings
from rest_framework import permissions
from .capabilities import has_capability


# ─── Helpers ─────────────────────────────────────────────────────────────────

CLIENT_ADMIN_ROLES = ('CHAIRMAN', 'CLIENT_ADMIN')
REQUESTER_ROLES = ('MEMBER', 'DEPARTMENT_HEAD')
BILLING_ROLES = ('BILLING_CONTACT',)
AUDITOR_ROLES = ('AUDITOR',)
CLIENT_SIDE_ROLES = (
    'MEMBER', 'CHAIRMAN', 'CLIENT_ADMIN', 'SITE_MANAGER',
    'DEPARTMENT_HEAD', 'BILLING_CONTACT', 'AUDITOR',
)


def _role(request):
    """Safely retrieve the authenticated user's role string."""
    if request.user and request.user.is_authenticated:
        return getattr(request.user, 'role', '')
    return ''


# ─── Single-Role Guards ───────────────────────────────────────────────────────

class IsMember(permissions.BasePermission):
    """Society residents / Department heads — can submit service requests."""
    message = "Access restricted to Society Members or Department Heads."

    def has_permission(self, request, view):
        return _role(request) in REQUESTER_ROLES


class IsChairman(permissions.BasePermission):
    """Society chairman / Client admin — elevated client-side access."""
    message = "Access restricted to Client Admins and Chairmen."

    def has_permission(self, request, view):
        return _role(request) in CLIENT_ADMIN_ROLES


class IsClientAdmin(IsChairman):
    """Alias for IsChairman supporting CLIENT_ADMIN and CHAIRMAN identically."""
    pass


class IsSiteManager(permissions.BasePermission):
    """Site manager — manages operations for assigned sites."""
    message = "Access restricted to Site Managers."

    def has_permission(self, request, view):
        return _role(request) == 'SITE_MANAGER'


class IsDepartmentHead(IsMember):
    """Department head / Ward in-charge (maps identically to MEMBER)."""
    pass


class IsBillingContact(permissions.BasePermission):
    """Billing contact — invoices, annexures, PO and cost centres only."""
    message = "Access restricted to Billing Contacts."

    def has_permission(self, request, view):
        return _role(request) == 'BILLING_CONTACT'


class IsAuditor(permissions.BasePermission):
    """Read-only auditor."""
    message = "Access restricted to Auditors."

    def has_permission(self, request, view):
        return _role(request) == 'AUDITOR'


class ReadOnlyForAuditor(permissions.BasePermission):
    """Denies all write/unsafe methods for AUDITOR users."""
    message = "Auditors have read-only access."

    def has_permission(self, request, view):
        if _role(request) == 'AUDITOR' and request.method not in permissions.SAFE_METHODS:
            return False
        return True


class DenyBillingContact(permissions.BasePermission):
    """
    Blocks BILLING_CONTACT from worker personal data, KYC documents,
    attendance selfies, and raw task/inspection photos.
    """
    message = "Billing contacts cannot access worker personal data, selfies, or raw photos."

    def has_permission(self, request, view):
        return _role(request) != 'BILLING_CONTACT'


class IsWorker(permissions.BasePermission):
    """Field worker — can only access their own jobs and attendance."""
    message = "Access restricted to verified Workers."

    def has_permission(self, request, view):
        return _role(request) == 'WORKER'


class IsSupervisor(permissions.BasePermission):
    """Ops supervisor — can manage assignments and update statuses."""
    message = "Access restricted to Supervisors."

    def has_permission(self, request, view):
        return _role(request) == 'SUPERVISOR'


class IsDirector(permissions.BasePermission):
    """Platform director — full administrative access."""
    message = "Access restricted to Directors."

    def has_permission(self, request, view):
        return _role(request) == 'DIRECTOR'


# ─── Composite Guards (most commonly used) ────────────────────────────────────

class IsClientUser(permissions.BasePermission):
    """
    Client-side roles — Members, Chairmen, Client Admins, Site Managers,
    Department Heads, Billing Contacts, and Auditors.
    """
    message = "Access restricted to Client Users."

    def has_permission(self, request, view):
        return _role(request) in CLIENT_SIDE_ROLES


class IsOpsUser(permissions.BasePermission):
    """
    Supervisors, Directors, and internal Staff with roster/ops capability.
    Used for: worker assignment, status overrides, verification.
    """
    message = "Access restricted to Supervisors and Directors."

    def has_permission(self, request, view):
        if _role(request) in ('SUPERVISOR', 'DIRECTOR'):
            return True
        if _role(request) == 'STAFF':
            return has_capability(request.user, 'roster.edit') or has_capability(request.user, 'workers.edit')
        return False


class IsDirectorOnly(permissions.BasePermission):
    """
    Directors and SUPER_ADMIN Staff — for sensitive actions like pricing changes,
    platform analytics, and permanent user management.
    """
    message = "Access restricted to Directors."

    def has_permission(self, request, view):
        if _role(request) == 'DIRECTOR':
            return True
        if _role(request) == 'STAFF':
            return has_capability(request.user, 'staff.manage')
        return False


class IsStaffConsoleEnabled(permissions.BasePermission):
    """Gates all /api/staff/ endpoints behind STAFF_CONSOLE_ENABLED feature flag."""
    message = "Staff Console is disabled."

    def has_permission(self, request, view):
        return bool(getattr(settings, 'STAFF_CONSOLE_ENABLED', False))


class IsStaffUser(permissions.BasePermission):
    """Allows only authenticated internal STAFF/DIRECTOR users with an active StaffProfile."""
    message = "Access restricted to Altsan internal staff."

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        return _role(request) in ('STAFF', 'DIRECTOR') and has_capability(request.user, 'roster.view') or (
            _role(request) in ('STAFF', 'DIRECTOR') and getattr(request.user, 'staff_profile', None) is not None
            and request.user.staff_profile.status == 'ACTIVE'
        )


def require_capability(capability):
    """Factory returning a DRF BasePermission class checking `has_capability(user, capability)`."""
    class _CapabilityGuard(permissions.BasePermission):
        message = f"Missing required staff capability: {capability}"

        def has_permission(self, request, view):
            if not getattr(settings, 'STAFF_CONSOLE_ENABLED', False):
                return False
            if _role(request) not in ('STAFF', 'DIRECTOR'):
                return False
            return has_capability(request.user, capability)

    _CapabilityGuard.__name__ = f"Require_{capability.replace('.', '_')}"
    return _CapabilityGuard


class IsAuthenticatedAndNotWorker(permissions.BasePermission):
    """
    Any authenticated user who is NOT a worker.
    Used for general data endpoints that workers shouldn't query freely.
    """
    message = "Workers cannot access this endpoint directly."

    def has_permission(self, request, view):
        role = _role(request)
        return bool(role) and role != 'WORKER'


# ─── Read-safe Guard (safe methods for broader roles) ─────────────────────────

class IsOpsOrReadOnly(permissions.BasePermission):
    """
    Safe (GET/HEAD/OPTIONS) methods are allowed for any authenticated user.
    Write methods are restricted to Ops (SUPERVISOR, DIRECTOR).
    """
    message = "Write access restricted to Supervisors and Directors."

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        return _role(request) in ('SUPERVISOR', 'DIRECTOR')


# ─── Object-Level Ownership Guards ───────────────────────────────────────────

class IsOwnerOrOps(permissions.BasePermission):
    """
    Object-level guard.
    - Ops (SUPERVISOR, DIRECTOR) always have access.
    - Others can only access objects they own.

    Ownership is determined by checking the object's `reporter`, `user`,
    or `worker.user` field against the requesting user.
    """
    message = "You do not have permission to access this object."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        role = _role(request)

        # Ops always wins
        if role in ('SUPERVISOR', 'DIRECTOR'):
            return True

        # Safe-method reads allowed for owners
        user = request.user

        # ServiceRequest reporter
        if hasattr(obj, 'reporter') and obj.reporter == user:
            return True

        # WorkerProfile owner
        if hasattr(obj, 'user') and obj.user == user:
            return True

        # Assignment: worker
        if hasattr(obj, 'worker') and hasattr(obj.worker, 'user') and obj.worker.user == user:
            return True

        # Attendance → assignment → worker
        if hasattr(obj, 'assignment') and hasattr(obj.assignment, 'worker'):
            if obj.assignment.worker.user == user:
                return True

        # Review: reviewer or reviewee
        if hasattr(obj, 'reviewer') and obj.reviewer == user:
            return True
        if hasattr(obj, 'reviewee') and obj.reviewee == user:
            return True

        return False


class IsWorkerSelf(permissions.BasePermission):
    """
    Object-level: allows a WORKER to access only their own WorkerProfile.
    Directors and Supervisors can always access.
    """
    message = "Workers can only access their own profile."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        role = _role(request)
        if role in ('SUPERVISOR', 'DIRECTOR'):
            return True
        if role == 'WORKER' and hasattr(obj, 'user'):
            return obj.user == request.user
        return False


# ─── Society-scoped Guards ────────────────────────────────────────────────────

class IsSocietyMember(permissions.BasePermission):
    """
    Object-level: user has an active Membership in obj.society.
    Used for reading a ServiceRequest, Attendance, ChatMessage.
    Returns False (caller raises Http404) if no matching Membership.

    Directors always pass. Workers are not checked here (use IsWorkerSelf).
    """
    message = "You are not a member of this society."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        role = _role(request)
        if role == 'DIRECTOR':
            return True
        if role == 'WORKER':
            return True  # defer to viewset-level worker checks

        # Resolve society from obj
        society = getattr(obj, 'society', None)
        if society is None:
            return False

        from .models import Membership
        return Membership.objects.filter(
            user=request.user,
            society=society,
            is_active=True
        ).exists()


class IsSocietyChairman(permissions.BasePermission):
    """
    Object-level: user has an active Membership with role=CHAIRMAN in obj.society.
    Also passes for Supervisors (of that society) and Directors.

    Used for: approving members, editing SocietySettings, creating invite codes.
    """
    message = "Only the Chairman or Director can perform this action."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        role = _role(request)
        if role == 'DIRECTOR':
            return True

        society = getattr(obj, 'society', obj if hasattr(obj, 'memberships') else None)
        if society is None:
            return False

        from .models import Membership
        return Membership.objects.filter(
            user=request.user,
            society=society,
            role__in=CLIENT_ADMIN_ROLES,
            is_active=True
        ).exists()


class IsStaffIPAllowed(permissions.BasePermission):
    """
    Optional IP allowlist check for sensitive staff endpoints (FINANCE, TECH_ADMIN).
    Reads settings.STAFF_IP_ALLOWLIST (list of IPs or CIDRs). When empty, allows all.
    """
    message = "Access denied: client IP is not in the configured staff IP allowlist."

    def has_permission(self, request, view):
        from django.conf import settings
        import ipaddress
        from .staff_auth import get_client_ip

        allowlist = getattr(settings, 'STAFF_IP_ALLOWLIST', None) or []
        if not allowlist:
            return True

        client_ip_str = get_client_ip(request)
        if not client_ip_str:
            return False

        try:
            client_ip = ipaddress.ip_address(client_ip_str)
        except ValueError:
            return False

        for entry in allowlist:
            try:
                net = ipaddress.ip_network(str(entry).strip(), strict=False)
                if client_ip in net:
                    return True
            except ValueError:
                continue
        return False


class IsStaffPayrollEnabled(permissions.BasePermission):
    """Returns 404 when STAFF_PAYROLL_ENABLED is False."""
    def has_permission(self, request, view):
        from django.conf import settings
        from django.http import Http404
        if not getattr(settings, 'STAFF_PAYROLL_ENABLED', False):
            raise Http404("Not found.")
        return True


class IsStaffInvoicesEnabled(permissions.BasePermission):
    """Returns 404 when STAFF_INVOICES_ENABLED is False."""
    def has_permission(self, request, view):
        from django.conf import settings
        from django.http import Http404
        if not getattr(settings, 'STAFF_INVOICES_ENABLED', False):
            raise Http404("Not found.")
        return True


class IsStaffTasksEnabled(permissions.BasePermission):
    """Returns 404 when STAFF_TASKS_ENABLED is False."""
    def has_permission(self, request, view):
        from django.conf import settings
        from django.http import Http404
        if not getattr(settings, 'STAFF_TASKS_ENABLED', False):
            raise Http404("Not found.")
        return True


class IsStaffChatEnabled(permissions.BasePermission):
    """Returns 404 when STAFF_CHAT_ENABLED is False."""
    def has_permission(self, request, view):
        from django.conf import settings
        from django.http import Http404
        if not getattr(settings, 'STAFF_CHAT_ENABLED', False):
            raise Http404("Not found.")
        return True


class IsStaffChangeRequestsEnabled(permissions.BasePermission):
    """Returns 404 when STAFF_CHANGE_REQUESTS_ENABLED is False."""
    def has_permission(self, request, view):
        from django.conf import settings
        from django.http import Http404
        if not getattr(settings, 'STAFF_CHANGE_REQUESTS_ENABLED', False):
            raise Http404("Not found.")
        return True


class IsHospitalityPOSEnabled(permissions.BasePermission):
    """Returns 404 when HOSPITALITY_POS_ENABLED is False."""
    def has_permission(self, request, view):
        from django.conf import settings
        from django.http import Http404
        if not getattr(settings, 'HOSPITALITY_POS_ENABLED', False):
            raise Http404("Not found.")
        return True
