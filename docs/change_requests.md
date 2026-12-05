# Altsan Console — Change Requests & Signed Configuration Bundles

## 1. Security Model & Scope Boundaries
- **Feature Flag:** Gated by `STAFF_CHANGE_REQUESTS_ENABLED` (default `False`). When `False`, `/api/staff/change-requests/*` returns `404` and `/api/config/bundle/` returns a baseline empty payload (`version: 0`).
- **Allowlist Only:** Only non-executable configuration keys under `terminology`, `theme.tokens`, `flags.non_security`, `dashboard.widgets`, `nav.items` (security-critical items cannot be hidden), `forms.fields`, `templates.checklists`, `templates.shifts`, `notifications.templates`, and `banners.announcements` (safe Markdown subset) are accepted.
- **Hard Denylist:** Keys or values referencing permissions, roles, capabilities, authentication/MFA/TOTP, sessions, payroll, billing/invoices, security settings, secrets, raw HTML, CSS, or JavaScript are rejected at creation, validation, and publish.
- **Validation Gates:** Every change request must pass schema/length checks, WCAG AA contrast ratio (`>= 4.5:1` for text), English + Hindi completeness, injection/secret scanning, and a screen render check before submission.

## 2. Maker-Approver, Preview, Rollout & Rollback
- **Maker-Approver Separation:** The `author` can never approve their own `ChangeRequest` (`approver != author`). `LOW`/`MEDIUM` risk requires 1 `SUPER_ADMIN` approval; `HIGH` risk requires **2 distinct `SUPER_ADMIN` approvers**.
- **Emergency Break-Glass:** Requires an active `BreakGlassGrant`, a mandatory typed reason, full safety validation, and automatically creates a `CRITICAL` `CHANGE_POST_REVIEW` `StaffTask`.
- **Staff-Only Preview:** `/api/staff/change-requests/<id>/preview/` is restricted strictly to the `author` and `SUPER_ADMIN` reviewers; client roles cannot access any `/api/staff/change-requests/` endpoint.
- **Signed Bundles & Client Verification:** Published `ConfigBundle` payloads are signed server-side using HMAC-SHA256 (`CONFIG_BUNDLE_SIGNING_KEY`, distinct from `SECRET_KEY`). Client apps (`frontend-web`, `mobile-app`) verify bundle structure/signatures, cache the last-known-good bundle, ignore invalid bundles, and report errors to `/api/config/error/`.
- **Error Spike & Rollback:** One-click rollback creates a new monotonic `ConfigBundle` from the previous good version. If `/api/config/error/` detects a spike (`>= CONFIG_ERROR_SPIKE_THRESHOLD` in 15 minutes), it opens a `CRITICAL` `StaffTask` and triggers automatic rollback when `STAFF_CHANGE_AUTO_ROLLBACK_ENABLED=True`.

## 3. Code Release Records & Protected-Branch Deployment
- The Console **never** holds GitHub, Vercel, or Render deploy tokens and **never** executes deployments.
- `CodeReleaseRecord` links a GitHub PR, commit SHA, CI status (`PASSED`), and `SUPER_ADMIN` approval (`approved_by != author`).
- Actual code deployment runs strictly through protected Git branches (`main`) with required CI checks and required reviewers in the pipeline.
