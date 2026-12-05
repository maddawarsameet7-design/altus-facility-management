# Altsan RBAC Permission Matrix

All client-scoped endpoints inherit `SocietyScopedMixin`, which returns **404 Not Found** for any cross-client object access so tenant IDs cannot be probed.

| Role | Alias / Equivalence | Tenant Scope | Operational Read | Operational Write | Worker PII, KYC, Selfies, Raw Photos | Invoices, Annexures, PO, CostCentres |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `DIRECTOR` | Platform Admin | All clients | Full | Full | Full | Full |
| `SUPERVISOR` | Ops Supervisor | Assigned clients (`Membership`) | Full in client | Assign, inspect, resolve, verify | Yes (assigned clients) | Read-only summary |
| `CLIENT_ADMIN` | Equivalent to `CHAIRMAN` | Own client (+ `ClientGroup` if group admin) | Full in client | Areas, posts, checklists, requests, invites | Operational view (no raw KYC edit) | Full read |
| `CHAIRMAN` | Preserved for Housing Societies | Own society | Full in society | Society settings, invites, requests | Operational view | Full read |
| `SITE_MANAGER` | Campus / Site Lead | Assigned `Site`(s) in client | Own site(s) | Roster, shifts, requests, inspections | Site roster only | None |
| `DEPARTMENT_HEAD` | Equivalent to `MEMBER` | Own `assigned_areas` (departments/zones) | Own departments/zones only | Raise requests & sign off checklists in own zones | **None** | None |
| `MEMBER` | Preserved for Housing Societies | Own society (or `assigned_areas` if set) | Own society | Raise requests / complaints | **None** | None |
| `BILLING_CONTACT` | Finance / Accounts | Own client | Attendance annexure counts only | PO / CostCentre billing metadata | **NEVER** (403 on worker/selfie/photo endpoints) | Full read (invoices, annexures, PO, cost centres, GST) |
| `AUDITOR` | Compliance Auditor | Own client | Read-only across client ops & logs | **DENIED (403)** on all unsafe methods | Masked / audit summary | Read-only |
| `WORKER` | Field Staff | Self | Own schedule & tasks | Clock-in/out, task completion & photos | Own profile only | Own payslip only |

