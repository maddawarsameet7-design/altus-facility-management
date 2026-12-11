from django.conf import settings
from django.contrib import admin
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)
from rest_framework.throttling import ScopedRateThrottle
from core.throttles import (
    LoginUserIPThrottle, LoginIPThrottle, LoginUsernameThrottle, TokenRefreshThrottle
)


class ThrottledTokenObtainPairView(TokenObtainPairView):
    throttle_classes = [ScopedRateThrottle, LoginUserIPThrottle, LoginIPThrottle, LoginUsernameThrottle]
    throttle_scope = 'login'


class ThrottledTokenRefreshView(TokenRefreshView):
    throttle_classes = [TokenRefreshThrottle]
    throttle_scope = 'token_refresh'
from core.views import (
    ClientProfileViewSet, WorkerViewSet, PropertyViewSet, 
    ServiceCategoryViewSet, ServiceRequestViewSet,
    ReviewViewSet, ChatMessageViewSet, 
    UserProfileView, RegisterView, DashboardStatsView, DeviceTokenView,
    HealthCheckView
)
from core.views_otp import (
    WorkerOTPRequestView, WorkerOTPVerifyView, RevokeWorkerSessionsView,
    IssueFallbackLoginCodeView, ApproveWorkerDeviceView, WorkerPayslipView
)
from core.views_attendance import (
    ClockInView, ClockOutView, MyAttendanceHistoryView,
    WorkerLocationUpdateView, AttendanceViewSet
)
from core.views_society import (
    SocietyViewSet, SiteViewSet, SocietySettingsViewSet, JoinSocietyView,
    TerminologyView, CostCentreViewSet, InvoiceViewSet, ClientGroupRollupView,
    MonthlyReportView
)
from core.views_payments import CreateRazorpayOrderView, VerifyRazorpayPaymentView
from core.views_staffing import (
    PostViewSet, ShiftViewSet, RosterAssignmentViewSet, DailyRosterViewSet,
    LeaveRecordViewSet, AlertViewSet, AuditLogViewSet,
    RosterClockInView, RosterClockOutView, RosterBoardTodayView,
    MyScheduleView, MarkSlotAbsentView, UnfilledRosterView,
    AttendanceCorrectionView, SelfieDownloadView,
    ReplacementRequestViewSet, MyOffersView, AcceptOfferView,
    DeclineOfferView, ReplacementMetricsView, NotificationViewSet,
    Generate24x7ShiftsView
)
from core.views_housekeeping import (
    AreaViewSet, TaskTemplateViewSet, TaskInstanceViewSet,
    HousekeepingBoardView, InspectionViewSet, ComplaintViewSet,
    SupplyItemViewSet, SupplyRequestViewSet, QualityScoreView,
    PhotoFileDownloadView, TaskSignOffView, GenerateRoundTasksView
)
from core.views_staff import (
    StaffLoginView, StaffMFAEnrollView, StaffMFAVerifyView,
    StaffSessionListView, StaffRevokeAllSessionsView,
    StaffWorkerRevealView, BreakGlassGrantView, BreakGlassRevokeView,
    StaffInvoiceListCreateView, StaffInvoiceApproveView,
    StaffUserListCreateView, StaffUserDisableView, StaffAccessReviewView, StaffReissueEnrollmentView,
    StaffAuditLogListView, StaffAuditLogExportView,
    StaffClientListView, StaffClientContractUpdateView, StaffSiteCreateView, StaffClientInviteAdminView,
    StaffWorkerListView, StaffWorkerVerifyView,
    StaffWorkerDeviceApprovalView, StaffWorkerIssueLoginCodeView, StaffWorkerRevokeSessionsView,
    StaffOpsControlRoomView, StaffSystemHealthView, StaffMeProfileView,
    StaffExecutiveOverviewView, StaffPayrollListCreateView, StaffPayrollApproveView,
    StaffBackupCheckView,
)
from core.views_staff_tasks import (
    StaffTaskListCreateView, StaffTaskActionView,
    StaffTaskMetricsView, StaffRoutineListCompleteView,
)
from core.views_staff_admin import (
    StaffApprovalsInboxView, StaffApprovalDecideView, StaffRiskCentreView,
    StaffBusinessDashboardView, StaffIncidentCommandView, StaffIncidentReviewView,
    StaffPrivacyCentreView, StaffOrgSettingsView, StaffSOPLibraryView,
    StaffDelegationView, StaffSupportViewAsView,
)
from core.views_staff_chat import (
    StaffChatChannelListCreateView, StaffChatMessageListCreateView,
    StaffChatMessageDetailView, StaffChatAttachmentView, StaffDMAdminAccessView,
)
from core.views_change_requests import (
    ConfigLoadErrorReportView,
    PublicConfigBundleView,
    StaffChangeRequestActionView,
    StaffChangeRequestListCreateView,
    StaffChangeRequestPreviewView,
    StaffCodeReleaseRecordView,
    StaffConfigBundleListView,
)
from core.auth_context import AuthContextSelectView, AuthContextView
from core.views_pos import (
    POSAggregatorSyncView,
    POSAggregatorWebhookView,
    POSKDSView,
    POSMenuView,
    POSOrderActionView,
    POSOrderListCreateView,
    POSTableView,
    POSZReportView,
)

router = DefaultRouter()
router.register(r'clients', ClientProfileViewSet, basename='client')
router.register(r'workers', WorkerViewSet, basename='worker')
router.register(r'properties', PropertyViewSet, basename='property')
router.register(r'services', ServiceCategoryViewSet, basename='service')
router.register(r'requests', ServiceRequestViewSet, basename='request')
router.register(r'reviews', ReviewViewSet, basename='review')
router.register(r'chats', ChatMessageViewSet, basename='chat')
router.register(r'attendance', AttendanceViewSet, basename='attendance')
router.register(r'societies', SocietyViewSet, basename='society')
router.register(r'sites', SiteViewSet, basename='site')
router.register(r'society-settings', SocietySettingsViewSet, basename='society-settings')
router.register(r'cost-centres', CostCentreViewSet, basename='cost-centre')
router.register(r'invoices', InvoiceViewSet, basename='invoice')
router.register(r'roster/posts', PostViewSet, basename='roster-post')
router.register(r'roster/shifts', ShiftViewSet, basename='roster-shift')
router.register(r'roster/assignments', RosterAssignmentViewSet, basename='roster-assignment')
router.register(r'roster/daily', DailyRosterViewSet, basename='roster-daily')
router.register(r'roster/leaves', LeaveRecordViewSet, basename='roster-leave')
router.register(r'roster/alerts', AlertViewSet, basename='roster-alert')
router.register(r'roster/audit-logs', AuditLogViewSet, basename='roster-audit-log')
router.register(r'roster/replacements', ReplacementRequestViewSet, basename='roster-replacement')
router.register(r'notifications', NotificationViewSet, basename='notification')
router.register(r'housekeeping/areas', AreaViewSet, basename='housekeeping-area')
router.register(r'housekeeping/templates', TaskTemplateViewSet, basename='housekeeping-template')
router.register(r'housekeeping/tasks', TaskInstanceViewSet, basename='housekeeping-task')
router.register(r'housekeeping/inspections', InspectionViewSet, basename='housekeeping-inspection')
router.register(r'housekeeping/complaints', ComplaintViewSet, basename='housekeeping-complaint')
router.register(r'housekeeping/supplies', SupplyItemViewSet, basename='housekeeping-supply-item')
router.register(r'housekeeping/supply-requests', SupplyRequestViewSet, basename='housekeeping-supply-request')

_admin_path = getattr(settings, 'DJANGO_ADMIN_PATH', 'admin/').lstrip('/')
if not _admin_path.endswith('/'):
    _admin_path += '/'

urlpatterns = [
    path(_admin_path, admin.site.urls),
    
    # Auth endpoints (must be before the router include)
    path('api/auth/login/', ThrottledTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/auth/refresh/', ThrottledTokenRefreshView.as_view(), name='token_refresh'),
    path('api/auth/register/', RegisterView.as_view(), name='register'),
    path('api/auth/otp/request/', WorkerOTPRequestView.as_view(), name='worker_otp_request'),
    path('api/auth/otp/verify/', WorkerOTPVerifyView.as_view(), name='worker_otp_verify'),
    path('api/auth/context/', AuthContextView.as_view(), name='auth_context'),
    path('api/auth/context/select/', AuthContextSelectView.as_view(), name='auth_context_select'),
    path('api/health/', HealthCheckView.as_view(), name='health_check'),
    
    # User profile & dashboard (must be before the router include)
    path('api/user/me/', UserProfileView.as_view(), name='user_profile'),
    path('api/user/device-token/', DeviceTokenView.as_view(), name='device_token'),
    path('api/dashboard/stats/', DashboardStatsView.as_view(), name='dashboard_stats'),
    
    # Payments
    path('api/payments/create-order/', CreateRazorpayOrderView.as_view(), name='create_payment_order'),
    path('api/payments/verify/', VerifyRazorpayPaymentView.as_view(), name='verify_payment'),
    
    # Existing request-based attendance endpoints (untouched)
    path('api/attendance/clock-in/', ClockInView.as_view(), name='clock_in'),
    path('api/attendance/clock-out/', ClockOutView.as_view(), name='clock_out'),
    path('api/attendance/my-history/', MyAttendanceHistoryView.as_view(), name='my_attendance_history'),
    
    # Roster-based staffing attendance & operational endpoints
    path('api/roster/clock-in/', RosterClockInView.as_view(), name='roster_clock_in'),
    path('api/roster/clock-out/', RosterClockOutView.as_view(), name='roster_clock_out'),
    path('api/roster/today/', RosterBoardTodayView.as_view(), name='roster_board_today'),
    path('api/roster/my-schedule/', MyScheduleView.as_view(), name='roster_my_schedule'),
    path('api/roster/unfilled/', UnfilledRosterView.as_view(), name='roster_unfilled'),
    path('api/roster/<uuid:pk>/mark-absent/', MarkSlotAbsentView.as_view(), name='roster_mark_absent'),
    path('api/roster/attendance/<uuid:pk>/correct/', AttendanceCorrectionView.as_view(), name='roster_attendance_correct'),
    path('api/roster/attendance/<uuid:pk>/selfie/', SelfieDownloadView.as_view(), name='roster_attendance_selfie'),

    # Replacement workflow endpoints
    path('api/roster/my-offers/', MyOffersView.as_view(), name='roster_my_offers'),
    path('api/roster/offers/<uuid:pk>/accept/', AcceptOfferView.as_view(), name='roster_offer_accept'),
    path('api/roster/offers/<uuid:pk>/decline/', DeclineOfferView.as_view(), name='roster_offer_decline'),
    path('api/roster/replacements/metrics/', ReplacementMetricsView.as_view(), name='roster_replacements_metrics'),
    path('api/roster/shifts/generate-24x7/', Generate24x7ShiftsView.as_view(), name='roster_generate_24x7'),

    # Worker location update (REST fallback)
    path('api/workers/location/', WorkerLocationUpdateView.as_view(), name='worker_location_update'),
    path('api/workers/<uuid:pk>/revoke-sessions/', RevokeWorkerSessionsView.as_view(), name='worker_revoke_sessions'),
    path('api/workers/<uuid:pk>/issue-login-code/', IssueFallbackLoginCodeView.as_view(), name='worker_issue_login_code'),
    path('api/workers/<uuid:pk>/device-approval/', ApproveWorkerDeviceView.as_view(), name='worker_device_approval'),
    path('api/workers/<uuid:pk>/payslips/', WorkerPayslipView.as_view(), name='worker_payslips'),

    # Housekeeping specialized views
    path('api/housekeeping/board/', HousekeepingBoardView.as_view(), name='housekeeping_board'),
    path('api/housekeeping/quality-score/', QualityScoreView.as_view(), name='housekeeping_quality_score'),
    path('api/housekeeping/photos/<uuid:pk>/file/', PhotoFileDownloadView.as_view(), name='housekeeping_photo_file'),
    path('api/housekeeping/tasks/<uuid:pk>/signoff/', TaskSignOffView.as_view(), name='housekeeping_task_signoff'),
    path('api/housekeeping/templates/<uuid:pk>/generate-rounds/', GenerateRoundTasksView.as_view(), name='housekeeping_generate_rounds'),
    path('api/reports/monthly/', MonthlyReportView.as_view(), name='monthly_report'),

    # Society join (invite code) & Terminology
    path('api/societies/join/', JoinSocietyView.as_view(), name='society_join'),
    path('api/terminology/', TerminologyView.as_view(), name='terminology'),
    path('api/client-groups/rollup/', ClientGroupRollupView.as_view(), name='client_group_rollup'),

    # Altsan Console (Internal Staff Portal) Auth & Governance
    path('api/staff/auth/login/', StaffLoginView.as_view(), name='staff_login'),
    path('api/staff/auth/mfa/enroll/', StaffMFAEnrollView.as_view(), name='staff_mfa_enroll'),
    path('api/staff/auth/mfa/verify/', StaffMFAVerifyView.as_view(), name='staff_mfa_verify'),
    path('api/staff/auth/sessions/', StaffSessionListView.as_view(), name='staff_sessions'),
    path('api/staff/auth/sessions/revoke-all/', StaffRevokeAllSessionsView.as_view(), name='staff_sessions_revoke_all'),
    path('api/staff/me/', StaffMeProfileView.as_view(), name='staff_me_profile'),
    path('api/staff/users/', StaffUserListCreateView.as_view(), name='staff_users'),
    path('api/staff/users/<uuid:pk>/disable/', StaffUserDisableView.as_view(), name='staff_user_disable'),
    path('api/staff/users/<uuid:pk>/reissue-enrollment/', StaffReissueEnrollmentView.as_view(), name='staff_user_reissue_enrollment'),
    path('api/staff/access-review/', StaffAccessReviewView.as_view(), name='staff_access_review'),
    path('api/staff/audit-logs/', StaffAuditLogListView.as_view(), name='staff_audit_logs'),
    path('api/staff/audit-logs/export/', StaffAuditLogExportView.as_view(), name='staff_audit_logs_export'),
    path('api/staff/clients/', StaffClientListView.as_view(), name='staff_clients'),
    path('api/staff/clients/<uuid:pk>/contract/', StaffClientContractUpdateView.as_view(), name='staff_client_contract'),
    path('api/staff/clients/<uuid:pk>/invite-admin/', StaffClientInviteAdminView.as_view(), name='staff_client_invite_admin'),
    path('api/staff/sites/', StaffSiteCreateView.as_view(), name='staff_sites'),
    path('api/staff/workers/', StaffWorkerListView.as_view(), name='staff_workers'),
    path('api/staff/workers/<uuid:pk>/reveal/', StaffWorkerRevealView.as_view(), name='staff_worker_reveal'),
    path('api/staff/workers/<uuid:pk>/verify/', StaffWorkerVerifyView.as_view(), name='staff_worker_verify'),
    path('api/staff/workers/<uuid:pk>/device-approval/', StaffWorkerDeviceApprovalView.as_view(), name='staff_worker_device_approval'),
    path('api/staff/workers/<uuid:pk>/issue-login-code/', StaffWorkerIssueLoginCodeView.as_view(), name='staff_worker_issue_login_code'),
    path('api/staff/workers/<uuid:pk>/revoke-sessions/', StaffWorkerRevokeSessionsView.as_view(), name='staff_worker_revoke_sessions'),
    path('api/staff/ops/control-room/', StaffOpsControlRoomView.as_view(), name='staff_ops_control_room'),
    path('api/staff/executive/overview/', StaffExecutiveOverviewView.as_view(), name='staff_executive_overview'),
    path('api/staff/payroll/', StaffPayrollListCreateView.as_view(), name='staff_payroll'),
    path('api/staff/payroll/<uuid:pk>/approve/', StaffPayrollApproveView.as_view(), name='staff_payroll_approve'),
    path('api/staff/tasks/', StaffTaskListCreateView.as_view(), name='staff_tasks'),
    path('api/staff/tasks/<uuid:pk>/action/', StaffTaskActionView.as_view(), name='staff_task_action'),
    path('api/staff/tasks/metrics/', StaffTaskMetricsView.as_view(), name='staff_task_metrics'),
    path('api/staff/tasks/routines/', StaffRoutineListCompleteView.as_view(), name='staff_task_routines'),
    path('api/staff/admin/approvals/', StaffApprovalsInboxView.as_view(), name='staff_admin_approvals'),
    path('api/staff/admin/approvals/<uuid:pk>/decide/', StaffApprovalDecideView.as_view(), name='staff_admin_approval_decide'),
    path('api/staff/admin/risk-centre/', StaffRiskCentreView.as_view(), name='staff_admin_risk_centre'),
    path('api/staff/admin/business/', StaffBusinessDashboardView.as_view(), name='staff_admin_business'),
    path('api/staff/incidents/', StaffIncidentCommandView.as_view(), name='staff_incidents'),
    path('api/staff/incidents/<uuid:pk>/review/', StaffIncidentReviewView.as_view(), name='staff_incident_review'),
    path('api/staff/admin/privacy/', StaffPrivacyCentreView.as_view(), name='staff_admin_privacy'),
    path('api/staff/admin/org-settings/', StaffOrgSettingsView.as_view(), name='staff_admin_org_settings'),
    path('api/staff/admin/sops/', StaffSOPLibraryView.as_view(), name='staff_admin_sops'),
    path('api/staff/admin/delegations/', StaffDelegationView.as_view(), name='staff_admin_delegations'),
    path('api/staff/admin/view-as/', StaffSupportViewAsView.as_view(), name='staff_admin_view_as'),
    path('api/staff/admin/view-as/<uuid:pk>/', StaffSupportViewAsView.as_view(), name='staff_admin_view_as_detail'),
    path('api/staff/chat/channels/', StaffChatChannelListCreateView.as_view(), name='staff_chat_channels'),
    path('api/staff/chat/channels/<uuid:channel_id>/messages/', StaffChatMessageListCreateView.as_view(), name='staff_chat_messages'),
    path('api/staff/chat/messages/<uuid:pk>/', StaffChatMessageDetailView.as_view(), name='staff_chat_message_detail'),
    path('api/staff/chat/attachments/<uuid:message_id>/', StaffChatAttachmentView.as_view(), name='staff_chat_attachment'),
    path('api/staff/chat/dm-access/', StaffDMAdminAccessView.as_view(), name='staff_chat_dm_access'),
    path('api/staff/system/health/', StaffSystemHealthView.as_view(), name='staff_system_health'),
    path('api/staff/system/backup-checks/', StaffBackupCheckView.as_view(), name='staff_system_backup_checks'),
    path('api/staff/break-glass/', BreakGlassGrantView.as_view(), name='staff_break_glass'),
    path('api/staff/break-glass/<uuid:pk>/revoke/', BreakGlassRevokeView.as_view(), name='staff_break_glass_revoke'),
    path('api/staff/invoices/', StaffInvoiceListCreateView.as_view(), name='staff_invoices'),
    path('api/staff/invoices/<uuid:pk>/approve/', StaffInvoiceApproveView.as_view(), name='staff_invoice_approve'),
    path('api/staff/change-requests/', StaffChangeRequestListCreateView.as_view(), name='staff_change_requests'),
    path('api/staff/change-requests/<uuid:pk>/', StaffChangeRequestActionView.as_view(), name='staff_change_request_action'),
    path('api/staff/change-requests/<uuid:pk>/preview/', StaffChangeRequestPreviewView.as_view(), name='staff_change_request_preview'),
    path('api/staff/config-bundles/', StaffConfigBundleListView.as_view(), name='staff_config_bundles'),
    path('api/staff/release-records/', StaffCodeReleaseRecordView.as_view(), name='staff_release_records'),
    path('api/config/bundle/', PublicConfigBundleView.as_view(), name='public_config_bundle'),
    path('api/config/error/', ConfigLoadErrorReportView.as_view(), name='public_config_error'),
    path('api/pos/menu/', POSMenuView.as_view(), name='pos_menu'),
    path('api/pos/tables/', POSTableView.as_view(), name='pos_tables'),
    path('api/pos/orders/', POSOrderListCreateView.as_view(), name='pos_orders'),
    path('api/pos/orders/<uuid:pk>/', POSOrderActionView.as_view(), name='pos_order_action'),
    path('api/pos/kds/', POSKDSView.as_view(), name='pos_kds'),
    path('api/pos/reports/z/', POSZReportView.as_view(), name='pos_z_report'),
    path('api/pos/aggregators/', POSAggregatorSyncView.as_view(), name='pos_aggregators'),
    path('api/pos/webhooks/aggregator/<str:provider>/', POSAggregatorWebhookView.as_view(), name='pos_aggregator_webhook'),
    
    # Router-generated API endpoints
    path('api/', include(router.urls)),
]
