# Altsan Console — Internal Staff Chat Architecture & Privacy

## Encryption Model (What Is Encrypted Where)
- **TOTP Secrets at Rest:** `StaffProfile.totp_secret` is encrypted at rest in PostgreSQL using `Fernet` (`enc:v1:...`) keyed from `STAFF_TOTP_KEY`.
- **Enrollment & Recovery Tokens:** `StaffEnrollmentToken.token_hash` (HMAC-SHA256) and `StaffProfile.recovery_codes_hashes` (Django password hashers) are stored hashed, never plaintext.
- **In Transit:** All REST (`/api/staff/chat/*`) and WebSocket (`wss://.../ws/staff/chat/<channel_id>/`) traffic is encrypted in transit via TLS.
- **At Rest:** Database storage (PostgreSQL) and private attachment storage (`PRIVATE_STORAGE_BUCKET` / S3) are encrypted at rest by the infrastructure provider.
- **Image EXIF Stripping:** Uploaded images (`STAFF_CHAT_ATTACHMENTS_ENABLED=True`) are re-encoded via Pillow to strip EXIF metadata before storage.
- **Not End-to-End Encrypted (Non-E2EE):** Messages are processed on the server to enforce PII/Aadhaar/bank-account redaction, search, retention, legal hold, and audited moderation. Staff should treat internal chat as an audited corporate workspace, not an E2EE messenger.

## Privacy & Access Controls
- **Automatic Redaction:** Aadhaar-like 12-digit patterns, IFSC codes, bank account numbers, and phone numbers are detected and redacted server-side before storage.
- **Attachment Guardrails:** Only image (`image/jpeg`, `image/png`, `image/webp`) and PDF (`application/pdf`) files up to `STAFF_CHAT_MAX_ATTACHMENT_BYTES` are accepted. ID document uploads are blocked outside channels marked `is_restricted=True` (HR). Files with `scan_status='PENDING'` or `'BLOCKED'` cannot be downloaded.
- **No Silent DM Reading:** Direct message channels cannot be read by an administrator without a `DMReadAccessGrant` carrying a typed reason, **two distinct `SUPER_ADMIN` approvals**, a time limit, and an immutable `AuditLog` entry.
- **Retention & Legal Hold:** Retention period is configured via `STAFF_CHAT_RETENTION_DAYS` (default `365`), overridden when `ChatChannel.legal_hold=True`. Deleted messages are moved to `DeletedChatAudit`.
- **WhatsApp Business:** Intentionally excluded; only the `ExternalMessagingProvider` extension point in `backend/core/chat_integrations.py` is defined.

