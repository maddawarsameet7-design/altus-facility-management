"""
Privacy pattern redaction and masked record-card resolution for Internal Staff Chat.
"""

import re
from .capabilities import has_capability
from .models import Complaint, DailyRoster, WorkerProfile
from .staff_serializers import mask_phone

AADHAAR_RE = re.compile(r'\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b')
IFSC_RE = re.compile(r'\b[A-Z]{4}0[A-Z0-9]{6}\b')
BANK_ACCT_RE = re.compile(r'\b\d{9,18}\b')
PHONE_RE = re.compile(r'\b(?:\+91[\s-]?)?[6-9]\d{9}\b')

REF_RE = re.compile(r'#(worker|shift|ticket):([0-9a-fA-F-]+)')


def scan_and_redact_message(text: str):
    """
    Detects Aadhaar-like 12-digit numbers, IFSC codes, bank account numbers, and phone numbers.
    Preserves internal #worker:<uuid>, #shift:<uuid>, #ticket:<uuid> references.
    Returns (redacted_text, list_of_detected_pattern_types).
    """
    if not text:
        return '', []
    detected = []
    preserved_refs = []

    def _hold_ref(match):
        preserved_refs.append(match.group(0))
        return f'__CHAT_REF_{len(preserved_refs) - 1}__'

    redacted = REF_RE.sub(_hold_ref, text)

    if AADHAAR_RE.search(redacted):
        detected.append('AADHAAR_PATTERN')
        redacted = AADHAAR_RE.sub('[REDACTED-ID]', redacted)
    if IFSC_RE.search(redacted):
        detected.append('IFSC_PATTERN')
        redacted = IFSC_RE.sub('[REDACTED-IFSC]', redacted)
    if PHONE_RE.search(redacted):
        detected.append('PHONE_PATTERN')
        redacted = PHONE_RE.sub('[REDACTED-PHONE]', redacted)
    if BANK_ACCT_RE.search(redacted):
        detected.append('BANK_ACCOUNT_PATTERN')
        redacted = BANK_ACCT_RE.sub('[REDACTED-BANK]', redacted)

    for idx, original in enumerate(preserved_refs):
        redacted = redacted.replace(f'__CHAT_REF_{idx}__', original)

    return redacted, detected


def resolve_record_cards(text: str, user):
    """
    Resolves #worker:<uuid>, #shift:<uuid>, #ticket:<uuid> references into
    masked summary cards respecting the user's capabilities (never unmasked PII).
    """
    cards = []
    for kind, ref_id in REF_RE.findall(text or ''):
        if kind == 'worker' and has_capability(user, 'workers.view_masked'):
            w = WorkerProfile.objects.select_related('user').filter(id=ref_id).first()
            if w:
                cards.append({
                    'type': 'worker',
                    'id': str(w.id),
                    'label': w.user.get_full_name() or w.user.username,
                    'status': w.verification_status,
                    'phone_masked': mask_phone(w.phone),
                })
        elif kind == 'shift' and has_capability(user, 'roster.view'):
            r = DailyRoster.objects.select_related('post', 'shift', 'society').filter(id=ref_id).first()
            if r:
                cards.append({
                    'type': 'shift',
                    'id': str(r.id),
                    'label': f"{r.post.name} ({r.society.name})",
                    'date': r.date.isoformat(),
                    'status': r.status,
                })
        elif kind == 'ticket' and has_capability(user, 'roster.view'):
            c = Complaint.objects.select_related('society').filter(id=ref_id).first()
            if c:
                cards.append({
                    'type': 'ticket',
                    'id': str(c.id),
                    'label': (c.description or '')[:80],
                    'society': c.society.name,
                    'status': c.status,
                    'priority': c.priority,
                })
    return cards

