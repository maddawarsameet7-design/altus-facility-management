# Altsan Console — Staff Capability & Permission Matrix

All `/api/staff/*` endpoints require:
1. `STAFF_CONSOLE_ENABLED=True`
2. Authenticated `User.role in ('STAFF', 'DIRECTOR')` with an `ACTIVE` `StaffProfile`
3. Verified TOTP MFA token (`mfa_verified=True` claim) and valid non-revoked `StaffSession`
4. Matching capability via `has_capability(user, capability)`

Client roles (`CHAIRMAN`, `MEMBER`, `CLIENT_ADMIN`, `SITE_MANAGER`, `DEPARTMENT_HEAD`, `BILLING_CONTACT`, `AUDITOR`, `SUPERVISOR`, `WORKER`) can **never** reach `/api/staff/*`.

| Domain / Resource | `SUPER_ADMIN` | `TECH_ADMIN` | `OPS_MANAGER` | `HR_PAYROLL` | `FINANCE` | `SALES_SUPPORT` | `AUDITOR` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Worker ID Docs & Selfies** | Reveal (logged) | None | Masked | Full (logged) | None | Masked | View (logged) |
| **Worker Bank & Salary** | View | None | None | Full (`payroll.prepare`) | View & Pay (`payroll.approve`) | None | View |
| **Client Contracts & Rates** | Full | None | View | None | Full | Full (Sales) / View (Support) | View |
| **Rosters & Attendance** | Full | View Masked | Full | View | View | Support View | View |
| **System Settings, Deploy Info, Flags** | Full | Full | None | None | None | None | View |
| **Staff Accounts & Roles** | Full | Create & Disable (cannot grant `> TECH_ADMIN`) | None | None | None | None | View |
| **Audit Log** | View + Export (logged) | System Events Only | None | None | None | None | Full View + Export (logged) |
| **Break-Glass Grant** | Grant (max 4h, notified) | None | None | None | None | None | None |

