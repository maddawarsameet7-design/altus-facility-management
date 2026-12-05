"""
Scope allowlist, hard denylist, WCAG contrast & EN/HI validation,
injection/secret scanning, and HMAC-SHA256 bundle signing for Change Requests.
"""
import hashlib
import hmac
import json
import re
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from .terminology import REQUIRED_TERM_KEYS

ALLOWLIST_CATEGORIES = (
    'terminology',
    'theme.tokens',
    'flags.non_security',
    'dashboard.widgets',
    'nav.items',
    'forms.fields',
    'templates.checklists',
    'templates.shifts',
    'notifications.templates',
    'banners.announcements',
)

DENYLIST_KEYWORDS = (
    'permission',
    'permissions',
    'role',
    'roles',
    'capability',
    'capabilities',
    'auth',
    'mfa',
    'totp',
    'session',
    'payroll',
    'billing',
    'invoice',
    'security',
    'secret',
    'token',
    'password',
    'csp',
    'cors',
    'allowlist',
    'database',
    'redis',
    'deploy',
    'webhook',
    'raw_html',
    'raw_css',
    'raw_js',
    'script',
    'javascript',
)

APPROVED_FONTS = {
    'Inter',
    'Plus Jakarta Sans',
    'Noto Sans',
    'Noto Sans Devanagari',
    'Roboto',
    'System UI',
}

APPROVED_NON_SECURITY_FLAGS = {
    'compact_density',
    'show_quick_tips',
    'enable_hindi_toggle',
    'enable_dark_mode',
    'show_coverage_countdown',
}

SECURITY_CRITICAL_NAV_IDS = {'audit', 'staff', 'health', 'profile', 'change_requests'}
APPROVED_WIDGET_IDS = {'ops_summary', 'coverage_rate', 'open_tasks', 'attendance_pulse', 'announcements'}
APPROVED_FORMS = {'complaint', 'inspection', 'worker_note'}
ALLOWED_NOTIFICATION_PLACEHOLDERS = {'worker_name', 'site_name', 'shift_time', 'task_title'}

HEX_COLOR_RE = re.compile(r'^#[0-9A-Fa-f]{6}$')
INJECTION_PATTERNS = (
    re.compile(r'<\s*/?\s*(script|style|iframe|svg|object|embed|link|meta|img|a|div|span|html|body)\b', re.I),
    re.compile(r'<[a-zA-Z][^>]*>'),
    re.compile(r'javascript\s*:', re.I),
    re.compile(r'vbscript\s*:', re.I),
    re.compile(r'data\s*:\s*text/html', re.I),
    re.compile(r'\bon[a-z]+\s*=', re.I),
    re.compile(r'expression\s*\(', re.I),
    re.compile(r'\beval\s*\(', re.I),
    re.compile(r'new\s+Function\s*\(', re.I),
)
SECRET_PATTERNS = (
    re.compile(r'sk_(live|test)_[A-Za-z0-9]{10,}'),
    re.compile(r'AIza[0-9A-Za-z\-_]{20,}'),
    re.compile(r'gh[pousr]_[A-Za-z0-9]{20,}'),
    re.compile(r'AKIA[0-9A-Z]{16}'),
    re.compile(r'-----BEGIN [A-Z ]*PRIVATE KEY-----'),
)
MARKDOWN_LINK_RE = re.compile(r'\[([^\]]+)\]\(([^)]+)\)')
PLACEHOLDER_RE = re.compile(r'\{([a-zA-Z0-9_]+)\}')


def _hex_to_rgb(hex_color):
    h = hex_color.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def _relative_luminance(rgb):
    def chan(c):
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = (chan(v) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast_ratio(fg_hex, bg_hex):
    l1 = _relative_luminance(_hex_to_rgb(fg_hex))
    l2 = _relative_luminance(_hex_to_rgb(bg_hex))
    lighter, darker = max(l1, l2), min(l1, l2)
    return (lighter + 0.05) / (darker + 0.05)


def is_denylisted_key(key):
    lowered = (key or '').strip().lower()
    if not lowered:
        return True
    if lowered == 'flags.non_security' or lowered.startswith('flags.non_security.'):
        sub = lowered[len('flags.non_security'):]
        return any(kw in sub for kw in DENYLIST_KEYWORDS)
    parts = re.split(r'[._\-/]+', lowered)
    if any(p in DENYLIST_KEYWORDS for p in parts):
        return True
    return any(kw in lowered for kw in ('script', 'javascript', 'password', 'secret', 'capability', 'capabilities', 'permission', 'payroll', 'billing', 'mfa', 'totp'))


def is_allowlisted_key(key):
    if is_denylisted_key(key):
        return False
    return any(key == cat or key.startswith(cat + '.') for cat in ALLOWLIST_CATEGORIES)


def _scan_value_for_injections_and_secrets(value, path, errors):
    if isinstance(value, str):
        for pat in INJECTION_PATTERNS:
            if pat.search(value):
                errors.append(f'{path}: disallowed HTML/script/style pattern detected')
                break
        for pat in SECRET_PATTERNS:
            if pat.search(value):
                errors.append(f'{path}: secret-like pattern detected')
                break
    elif isinstance(value, dict):
        for k, v in value.items():
            if is_denylisted_key(str(k)):
                errors.append(f'{path}.{k}: denylisted key "{k}" is forbidden')
            _scan_value_for_injections_and_secrets(v, f'{path}.{k}', errors)
    elif isinstance(value, list):
        for idx, item in enumerate(value):
            _scan_value_for_injections_and_secrets(item, f'{path}[{idx}]', errors)


def _validate_terminology(key, after, errors):
    if not isinstance(after, dict):
        errors.append(f'{key}: terminology payload must be an object with en and hi maps')
        return
    en_map = after.get('en')
    hi_map = after.get('hi')
    if not isinstance(en_map, dict) or not isinstance(hi_map, dict):
        errors.append(f'{key}: both "en" and "hi" translation objects are required')
        return
    all_keys = set(en_map.keys()) | set(hi_map.keys())
    if key == 'terminology' or key.count('.') == 1:
        for req in REQUIRED_TERM_KEYS:
            if req not in en_map or req not in hi_map:
                errors.append(f'{key}: missing required term "{req}" in en or hi')
    for term_k in all_keys:
        en_val = en_map.get(term_k, '')
        hi_val = hi_map.get(term_k, '')
        if not isinstance(en_val, str) or not en_val.strip():
            errors.append(f'{key}.en.{term_k}: non-empty English label required')
        if not isinstance(hi_val, str) or not hi_val.strip():
            errors.append(f'{key}.hi.{term_k}: non-empty Hindi label required')
        if len(str(en_val)) > 120 or len(str(hi_val)) > 120:
            errors.append(f'{key}.{term_k}: exceeds 120 character limit')


def _validate_theme(key, after, errors):
    if not isinstance(after, dict):
        errors.append(f'{key}: theme.tokens must be an object')
        return
    bg_page = after.get('bg_page', '#F5F7FA')
    bg_surface = after.get('bg_surface', '#FFFFFF')
    text_primary = after.get('text_primary', '#0F172A')
    text_secondary = after.get('text_secondary', '#475569')
    accent = after.get('accent', '#1D4ED8')
    for name, val in (
        ('bg_page', bg_page),
        ('bg_surface', bg_surface),
        ('text_primary', text_primary),
        ('text_secondary', text_secondary),
        ('accent', accent),
    ):
        if not isinstance(val, str) or not HEX_COLOR_RE.match(val):
            errors.append(f'{key}.{name}: must be a valid #RRGGBB hex color')
            return
    if contrast_ratio(text_primary, bg_surface) < 4.5:
        errors.append(f'{key}: text_primary contrast against bg_surface is below WCAG AA (4.5:1)')
    if contrast_ratio(text_primary, bg_page) < 4.5:
        errors.append(f'{key}: text_primary contrast against bg_page is below WCAG AA (4.5:1)')
    if contrast_ratio(text_secondary, bg_surface) < 4.5:
        errors.append(f'{key}: text_secondary contrast against bg_surface is below WCAG AA (4.5:1)')
    if contrast_ratio(accent, bg_surface) < 3.0:
        errors.append(f'{key}: accent contrast against bg_surface is below 3.0:1')
    font = after.get('font_family')
    if font is not None and font not in APPROVED_FONTS:
        errors.append(f'{key}.font_family: "{font}" is not in approved font list')
    logo = after.get('logo_asset')
    if logo is not None:
        if not isinstance(logo, str) or not (logo.startswith('/assets/scanned/') or logo.startswith('https://cdn.altsan.com/scanned/')):
            errors.append(f'{key}.logo_asset: must reference an uploaded and scanned asset path')


def _validate_flags(key, after, errors):
    if not isinstance(after, dict):
        errors.append(f'{key}: flags.non_security must be an object')
        return
    for flag_name, val in after.items():
        if flag_name not in APPROVED_NON_SECURITY_FLAGS:
            errors.append(f'{key}.{flag_name}: flag not in non-security allowlist')
        if not isinstance(val, bool):
            errors.append(f'{key}.{flag_name}: value must be boolean')


def _validate_widgets(key, after, errors):
    if not isinstance(after, list) or not after:
        errors.append(f'{key}: must be a non-empty list of widget configurations')
        return
    for item in after:
        if not isinstance(item, dict) or item.get('id') not in APPROVED_WIDGET_IDS:
            errors.append(f'{key}: unknown widget id "{item.get("id") if isinstance(item, dict) else item}"')
            continue
        if not item.get('label_en') or not item.get('label_hi'):
            errors.append(f'{key}.{item["id"]}: both label_en and label_hi are required')
        if len(str(item.get('label_en', ''))) > 80 or len(str(item.get('label_hi', ''))) > 80:
            errors.append(f'{key}.{item["id"]}: label exceeds 80 chars')
        if not isinstance(item.get('visible', True), bool) or not isinstance(item.get('order', 0), int):
            errors.append(f'{key}.{item["id"]}: visible must be bool and order must be int')


def _validate_nav(key, after, errors):
    if not isinstance(after, list) or not after:
        errors.append(f'{key}: must be a non-empty list of nav items')
        return
    visible_count = 0
    for item in after:
        if not isinstance(item, dict) or not item.get('id'):
            errors.append(f'{key}: each nav entry requires an id')
            continue
        nav_id = item['id']
        visible = item.get('visible', True)
        if not isinstance(visible, bool) or not isinstance(item.get('order', 0), int):
            errors.append(f'{key}.{nav_id}: visible must be bool and order must be int')
        if nav_id in SECURITY_CRITICAL_NAV_IDS and visible is False:
            errors.append(f'{key}.{nav_id}: security-critical navigation item cannot be hidden')
        if visible:
            visible_count += 1
        if not item.get('label_en') or not item.get('label_hi'):
            errors.append(f'{key}.{nav_id}: both label_en and label_hi are required')
    if visible_count == 0:
        errors.append(f'{key}: at least one navigation item must remain visible')


def _validate_forms(key, after, errors):
    if not isinstance(after, list):
        errors.append(f'{key}: forms.fields must be a list')
        return
    for item in after:
        if not isinstance(item, dict) or item.get('form') not in APPROVED_FORMS:
            errors.append(f'{key}: form must be one of {sorted(APPROVED_FORMS)}')
            continue
        if not item.get('field') or is_denylisted_key(str(item.get('field'))):
            errors.append(f'{key}: invalid or denylisted field name')
        if not item.get('label_en') or not item.get('label_hi'):
            errors.append(f'{key}: both label_en and label_hi are required')
        if not isinstance(item.get('required', False), bool):
            errors.append(f'{key}: required must be boolean')


def _validate_templates(key, after, errors):
    if not isinstance(after, dict):
        errors.append(f'{key}: template payload must be an object')
        return
    if key.startswith('templates.checklists'):
        if not after.get('title_en') or not after.get('title_hi'):
            errors.append(f'{key}: title_en and title_hi are required')
        items = after.get('items')
        if not isinstance(items, list) or not items or len(items) > 30:
            errors.append(f'{key}: items must contain 1..30 checklist entries')
    elif key.startswith('templates.shifts'):
        if not after.get('name') or len(str(after.get('name'))) > 80:
            errors.append(f'{key}: shift template name (<= 80 chars) required')
        grace = after.get('grace_minutes', 15)
        if not isinstance(grace, int) or grace < 0 or grace > 120:
            errors.append(f'{key}: grace_minutes must be 0..120')


def _validate_notifications(key, after, errors):
    if not isinstance(after, dict):
        errors.append(f'{key}: notification template must be an object')
        return
    for f_name, limit in (('title_en', 120), ('title_hi', 120), ('body_en', 500), ('body_hi', 500)):
        val = after.get(f_name, '')
        if not isinstance(val, str) or not val.strip() or len(val) > limit:
            errors.append(f'{key}.{f_name}: non-empty string <= {limit} chars required')
        for ph in PLACEHOLDER_RE.findall(str(val)):
            if ph not in ALLOWED_NOTIFICATION_PLACEHOLDERS:
                errors.append(f'{key}.{f_name}: unsupported placeholder "{{{ph}}}"')


def _validate_banners(key, after, errors):
    if not isinstance(after, dict):
        errors.append(f'{key}: announcement banner must be an object')
        return
    for f_name, limit in (('title_en', 120), ('title_hi', 120), ('markdown_en', 600), ('markdown_hi', 600)):
        val = after.get(f_name, '')
        if not isinstance(val, str) or not val.strip() or len(val) > limit:
            errors.append(f'{key}.{f_name}: non-empty string <= {limit} chars required')
        for _, url in MARKDOWN_LINK_RE.findall(str(val)):
            if not url.startswith('https://'):
                errors.append(f'{key}.{f_name}: banner links must use https://')


def validate_change_request_items(items):
    """
    Validate ChangeRequest.items against allowlist, denylist, schemas, contrast,
    EN/HI completeness, length limits, secret/script scans, and simulated render check.
    Returns dict: {valid: bool, errors: [...], checks: {...}, rendered_screens: [...]}.
    """
    errors = []
    if not isinstance(items, list) or not items:
        return {
            'valid': False,
            'errors': ['At least one configuration change item is required.'],
            'checks': {},
            'rendered_screens': [],
        }

    rendered_screens = set()
    for idx, item in enumerate(items):
        if not isinstance(item, dict):
            errors.append(f'item[{idx}]: must be an object with key, before, after')
            continue
        key = str(item.get('key', '')).strip()
        after = item.get('after')
        if is_denylisted_key(key):
            errors.append(f'item[{idx}] ({key}): key is on the security denylist and cannot be changed')
            continue
        if not is_allowlisted_key(key):
            errors.append(f'item[{idx}] ({key}): key is outside the configuration scope allowlist')
            continue

        _scan_value_for_injections_and_secrets(after, f'item[{idx}].after', errors)

        if key == 'terminology' or key.startswith('terminology.'):
            _validate_terminology(key, after, errors)
            rendered_screens.add('terminology')
        elif key == 'theme.tokens' or key.startswith('theme.tokens.'):
            _validate_theme(key, after, errors)
            rendered_screens.add('theme_preview')
        elif key == 'flags.non_security' or key.startswith('flags.non_security.'):
            _validate_flags(key, after, errors)
            rendered_screens.add('flags')
        elif key == 'dashboard.widgets' or key.startswith('dashboard.widgets.'):
            _validate_widgets(key, after, errors)
            rendered_screens.add('dashboard')
        elif key == 'nav.items' or key.startswith('nav.items.'):
            _validate_nav(key, after, errors)
            rendered_screens.add('navigation')
        elif key == 'forms.fields' or key.startswith('forms.fields.'):
            _validate_forms(key, after, errors)
            rendered_screens.add('forms')
        elif key.startswith('templates.'):
            _validate_templates(key, after, errors)
            rendered_screens.add('templates')
        elif key == 'notifications.templates' or key.startswith('notifications.templates.'):
            _validate_notifications(key, after, errors)
            rendered_screens.add('notifications')
        elif key == 'banners.announcements' or key.startswith('banners.announcements.'):
            _validate_banners(key, after, errors)
            rendered_screens.add('banners')

    valid = len(errors) == 0
    return {
        'valid': valid,
        'errors': errors,
        'checks': {
            'allowlist_and_denylist': valid,
            'schema_and_limits': valid,
            'contrast_and_theme': valid,
            'en_hi_completeness': valid,
            'injection_and_secret_scan': valid,
            'screen_render_check': valid,
        },
        'rendered_screens': sorted(rendered_screens),
    }


def _get_bundle_signing_key():
    key = (getattr(settings, 'CONFIG_BUNDLE_SIGNING_KEY', '') or '').strip()
    if key:
        return key
    if not getattr(settings, 'DEBUG', False) and not getattr(settings, 'TESTING', False):
        raise ImproperlyConfigured('CONFIG_BUNDLE_SIGNING_KEY must be configured when DEBUG=False.')
    return f'local-test-config-bundle-key:{settings.SECRET_KEY}'


def canonical_bundle_bytes(version, payload, rollout_stage, rollout_target):
    envelope = {
        'version': version,
        'payload': payload,
        'rollout_stage': rollout_stage,
        'rollout_target': rollout_target or {},
    }
    return json.dumps(envelope, sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode('utf-8')


def sign_config_bundle(version, payload, rollout_stage='ALL', rollout_target=None):
    raw = canonical_bundle_bytes(version, payload, rollout_stage, rollout_target or {})
    payload_hash = hashlib.sha256(raw).hexdigest()
    key = _get_bundle_signing_key().encode('utf-8')
    signature = hmac.new(key, raw, hashlib.sha256).hexdigest()
    return payload_hash, signature


def verify_config_bundle(bundle_dict):
    if not isinstance(bundle_dict, dict):
        return False
    version = bundle_dict.get('version')
    payload = bundle_dict.get('payload')
    signature = bundle_dict.get('signature', '')
    payload_hash = bundle_dict.get('payload_hash', '')
    if not isinstance(version, int) or not isinstance(payload, dict) or not signature or not payload_hash:
        return False
    expected_hash, expected_sig = sign_config_bundle(
        version,
        payload,
        bundle_dict.get('rollout_stage', 'ALL'),
        bundle_dict.get('rollout_target') or {},
    )
    return hmac.compare_digest(expected_hash, str(payload_hash)) and hmac.compare_digest(expected_sig, str(signature))

