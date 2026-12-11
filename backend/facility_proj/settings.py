import os
from datetime import timedelta
from pathlib import Path
import dj_database_url

try:
    from dotenv import load_dotenv
    _backend_env = Path(__file__).resolve().parent.parent / '.env'
    _root_env = Path(__file__).resolve().parent.parent.parent / '.env'
    if _backend_env.exists():
        load_dotenv(_backend_env)
    elif _root_env.exists():
        load_dotenv(_root_env)
    else:
        load_dotenv()
except ImportError:
    pass

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.environ.get('SECRET_KEY')
if not SECRET_KEY or any(SECRET_KEY.startswith(k) for k in ('django-insecure-', 'secret', 'changeme')) or len(SECRET_KEY) < 32:
    if os.environ.get('RENDER') or os.environ.get('RENDER_SERVICE_ID') or os.environ.get('RENDER_INSTANCE_ID') or not (os.environ.get('DEBUG', 'False').lower() in ('true', '1', 't')):
        import hashlib
        srv_id = os.environ.get('RENDER_SERVICE_ID', os.environ.get('RENDER_INSTANCE_ID', 'srv-d8gpa01kh4rs73aurodg-altsan-prod'))
        SECRET_KEY = hashlib.sha256(f'altsan-render-secure-salt-{srv_id}'.encode()).hexdigest()
    else:
        SECRET_KEY = 'django-insecure-production-ready-key-change-this'

DEBUG = os.environ.get('DEBUG', 'False').lower() in ('true', '1', 't')

# Razorpay Keys
RAZORPAY_KEY_ID = os.environ.get('RAZORPAY_KEY_ID', 'rzp_test_YourTestKeyIdHere')
RAZORPAY_KEY_SECRET = os.environ.get('RAZORPAY_KEY_SECRET', 'YourTestKeySecretHere')

allowed_hosts_env = os.environ.get('ALLOWED_HOSTS')
if allowed_hosts_env:
    ALLOWED_HOSTS = [h.strip() for h in allowed_hosts_env.split(',') if h.strip()]
elif DEBUG:
    ALLOWED_HOSTS = ['*', 'localhost', '127.0.0.1']
else:
    ALLOWED_HOSTS = ['altsan.com', 'api.altsan.com']

# On Render or in production, ensure valid hosts are present and avoid wildcard abort
if not DEBUG and (not ALLOWED_HOSTS or ALLOWED_HOSTS == ['*']):
    ALLOWED_HOSTS = ['altsan.com', 'api.altsan.com', 'localhost', '127.0.0.1']

RENDER_EXTERNAL_HOSTNAME = os.environ.get('RENDER_EXTERNAL_HOSTNAME')
if RENDER_EXTERNAL_HOSTNAME and RENDER_EXTERNAL_HOSTNAME not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(RENDER_EXTERNAL_HOSTNAME)

CSRF_TRUSTED_ORIGINS = [
    'https://altsan.com',
    'https://www.altsan.com',
    'https://api.altsan.com',
    'https://*.ngrok-free.app'
]
if RENDER_EXTERNAL_HOSTNAME:
    CSRF_TRUSTED_ORIGINS.append(f'https://{RENDER_EXTERNAL_HOSTNAME}')

INSTALLED_APPS = [
    'daphne',
    'channels',
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework_simplejwt.token_blacklist',
    'rest_framework',
    'corsheaders',
    'rest_framework_simplejwt',
    'storages',
    
    'core',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'core.middleware.CurrentUserMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

ROOT_URLCONF = 'facility_proj.urls'
ASGI_APPLICATION = 'facility_proj.asgi.application'
WSGI_APPLICATION = 'facility_proj.wsgi.application'

if os.environ.get('REDIS_URL'):
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels_redis.core.RedisChannelLayer",
            "CONFIG": {
                "hosts": [os.environ.get('REDIS_URL')],
            },
        },
    }
else:
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels.layers.InMemoryChannelLayer"
        }
    }

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / 'db.sqlite3',
    }
}

database_url = os.environ.get('DATABASE_URL')
if database_url:
    try:
        import socket
        from urllib.parse import urlparse
        parsed_url = urlparse(database_url)
        hostname = parsed_url.hostname
        port = parsed_url.port or 5432
        if hostname and hostname not in ('localhost', '127.0.0.1'):
            test_conn = socket.create_connection((hostname, port), timeout=2.5)
            test_conn.close()
        
        db_conf = dj_database_url.config(conn_max_age=600, conn_health_checks=True)
        # Actively test PostgreSQL credentials and database access
        if db_conf.get('ENGINE') == 'django.db.backends.postgresql':
            import psycopg2
            test_pg = psycopg2.connect(
                dbname=db_conf.get('NAME'),
                user=db_conf.get('USER'),
                password=db_conf.get('PASSWORD'),
                host=db_conf.get('HOST'),
                port=db_conf.get('PORT'),
                connect_timeout=3
            )
            test_pg.close()
        DATABASES['default'] = db_conf
    except Exception as e:
        import logging
        logging.warning(f"DATABASE_URL connection/authentication test failed ({e}). Gracefully falling back to SQLite.")
        if not DEBUG:
            raise
        DATABASES['default'] = {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }
elif DEBUG and os.environ.get('USE_LOCAL_POSTGRES', '').lower() in ('true', '1'):
    DATABASES['default'] = {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': 'altus',
        'USER': 'postgres',
        'PASSWORD': '1234',
        'HOST': 'localhost',
        'PORT': '5432',
    }

AUTH_USER_MODEL = 'core.User'

# ── Reverse Proxy IP Configuration ───────────────────────────
NUM_PROXIES = int(os.environ.get('NUM_PROXIES', 1 if not DEBUG else 0))

# ── Throttling Configuration ──────────────────────────────────
LOGIN_USER_IP_THROTTLE_RATE = os.environ.get('LOGIN_USER_IP_THROTTLE_RATE', '60/min' if DEBUG else '5/min')
LOGIN_IP_THROTTLE_RATE = os.environ.get('LOGIN_IP_THROTTLE_RATE', '120/min' if DEBUG else '30/min')
LOGIN_USER_THROTTLE_RATE = os.environ.get('LOGIN_USER_THROTTLE_RATE', '120/hour' if DEBUG else '20/hour')
TOKEN_REFRESH_THROTTLE_RATE = os.environ.get('TOKEN_REFRESH_THROTTLE_RATE', '120/min' if DEBUG else '60/min')
REGISTER_THROTTLE_RATE = os.environ.get('REGISTER_THROTTLE_RATE', '60/min' if DEBUG else '10/min')

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'core.authentication.WorkerAwareJWTAuthentication',
    ),
    'NUM_PROXIES': NUM_PROXIES,
    # ── RBAC: deny by default, each view overrides as needed ──
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    # ── Throttling: protect against brute-force & abuse ───────
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
        'rest_framework.throttling.ScopedRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': '100/min' if DEBUG else '20/min',
        'user': '1000/min' if DEBUG else '200/min',
        'login': LOGIN_USER_IP_THROTTLE_RATE,
        'login_user_ip': LOGIN_USER_IP_THROTTLE_RATE,
        'login_ip': LOGIN_IP_THROTTLE_RATE,
        'login_user': LOGIN_USER_THROTTLE_RATE,
        'token_refresh': TOKEN_REFRESH_THROTTLE_RATE,
        'register_ip': REGISTER_THROTTLE_RATE,
        'society_join': '60/hour' if DEBUG else '10/hour',
        'clock_in': '60/min' if DEBUG else '10/min',
        'clock_out': '60/min' if DEBUG else '10/min',
        'selfie': '60/min' if DEBUG else '30/min',
        'otp_request': '60/min' if DEBUG else '10/min',
        'otp_verify': '60/min' if DEBUG else '15/min',
        'complaint_create': '60/min' if DEBUG else '20/min',
        'supply_request_create': '60/min' if DEBUG else '20/min',
        'staff_reveal': '60/hour' if DEBUG else '20/hour',
    },
    # ── Pagination ─────────────────────────────────────────────
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 25,
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=60),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=1),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
}

CORS_ALLOW_ALL_ORIGINS = bool(DEBUG)
CORS_EXPOSE_HEADERS = ['Retry-After']

cors_env = os.environ.get('CORS_ALLOWED_ORIGINS')
if cors_env:
    CORS_ALLOWED_ORIGINS = [origin.strip() for origin in cors_env.split(',') if origin.strip()]
elif DEBUG:
    CORS_ALLOWED_ORIGINS = [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
    ]
else:
    CORS_ALLOWED_ORIGINS = [
        'https://altsan.com',
        'https://www.altsan.com',
        'https://app.altsan.com',
        'https://worker.altsan.com',
        'https://console.altsan.com',
    ]

# Permit all Vercel deployment preview and production origins
CORS_ALLOWED_ORIGIN_REGEXES = [
    r"^https://.*\.vercel\.app$",
]

# Ensure critical production origins are always permitted
if not DEBUG:
    for origin in ['https://altsan.com', 'https://www.altsan.com', 'https://app.altsan.com', 'https://worker.altsan.com', 'https://console.altsan.com']:
        if origin not in CORS_ALLOWED_ORIGINS:
            CORS_ALLOWED_ORIGINS.append(origin)

if RENDER_EXTERNAL_HOSTNAME and f'https://{RENDER_EXTERNAL_HOSTNAME}' not in CORS_ALLOWED_ORIGINS:
    CORS_ALLOWED_ORIGINS.append(f'https://{RENDER_EXTERNAL_HOSTNAME}')

from corsheaders.defaults import default_headers
CORS_ALLOW_HEADERS = [*default_headers, 'x-society-id', 'x-preview-change-request']

TIME_ZONE = 'UTC'
USE_TZ = True
STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

if os.environ.get('AWS_ACCESS_KEY_ID') and os.environ.get('AWS_STORAGE_BUCKET_NAME'):
    AWS_ACCESS_KEY_ID = os.environ.get('AWS_ACCESS_KEY_ID')
    AWS_SECRET_ACCESS_KEY = os.environ.get('AWS_SECRET_ACCESS_KEY')
    AWS_STORAGE_BUCKET_NAME = os.environ.get('AWS_STORAGE_BUCKET_NAME')
    AWS_S3_REGION_NAME = os.environ.get('AWS_S3_REGION_NAME', 'ap-south-1')
    AWS_S3_CUSTOM_DOMAIN = f'{AWS_STORAGE_BUCKET_NAME}.s3.amazonaws.com'
    AWS_DEFAULT_ACL = 'public-read'
    
    STORAGES = {
        "default": {
            "BACKEND": "storages.backends.s3boto3.S3Boto3Storage",
        },
        "staticfiles": {
            "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
        },
    }
else:
    STORAGES = {
        "default": {
            "BACKEND": "django.core.files.storage.FileSystemStorage",
        },
        "staticfiles": {
            "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
        },
    }

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

# ── Private Object / File Storage Configuration ───────────────
PRIVATE_STORAGE_ROOT = BASE_DIR / 'private_media'
PRIVATE_STORAGE_ROOT.mkdir(parents=True, exist_ok=True)
PRIVATE_STORAGE_BUCKET = os.environ.get('PRIVATE_STORAGE_BUCKET') or os.environ.get('AWS_STORAGE_BUCKET_NAME')

# ── Image Decompression Bomb Protection ───────────────────────
import PIL.Image
PIL.Image.MAX_IMAGE_PIXELS = 10_000_000

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Ensure staticfiles directory exists to eliminate startup warning
STATIC_ROOT.mkdir(parents=True, exist_ok=True)

TESTING = False

# ── OTP & SMS Configuration ─────────────────────────────────────────────────
OTP_HMAC_SECRET = os.environ.get('OTP_HMAC_SECRET')
if not OTP_HMAC_SECRET and DEBUG:
    OTP_HMAC_SECRET = SECRET_KEY
REDIS_URL = os.environ.get('REDIS_URL')
SMS_BACKEND = os.environ.get('SMS_BACKEND', 'core.sms.ConsoleSMSBackend')
SMS_PROVIDER = os.environ.get('SMS_PROVIDER', '')
TWILIO_ACCOUNT_SID = os.environ.get('TWILIO_ACCOUNT_SID', '')
TWILIO_AUTH_TOKEN = os.environ.get('TWILIO_AUTH_TOKEN', '')
TWILIO_PHONE_NUMBER = os.environ.get('TWILIO_PHONE_NUMBER', '')

# ── Altsan Console (Internal Staff Portal) Configuration ─────────────────────
STAFF_CONSOLE_ENABLED = os.environ.get('STAFF_CONSOLE_ENABLED', 'False').lower() in ('true', '1', 'yes')
STAFF_MFA_ISSUER = os.environ.get('STAFF_MFA_ISSUER', 'Altsan Console')
STAFF_IP_ALLOWLIST = [
    ip.strip() for ip in os.environ.get('STAFF_IP_ALLOWLIST', '').split(',') if ip.strip()
]
DJANGO_ADMIN_PATH = os.environ.get('DJANGO_ADMIN_PATH', 'admin/').lstrip('/') or 'admin/'
if not DJANGO_ADMIN_PATH.endswith('/'):
    DJANGO_ADMIN_PATH += '/'
STAFF_IDLE_TIMEOUT_MINUTES = int(os.environ.get('STAFF_IDLE_TIMEOUT_MINUTES', '30'))
STAFF_ABSOLUTE_TIMEOUT_HOURS = int(os.environ.get('STAFF_ABSOLUTE_TIMEOUT_HOURS', '8'))
STAFF_TOTP_KEY = os.environ.get('STAFF_TOTP_KEY', '')
STAFF_CHALLENGE_SIGNING_KEY = os.environ.get('STAFF_CHALLENGE_SIGNING_KEY', '')
STAFF_PAYROLL_ENABLED = os.environ.get('STAFF_PAYROLL_ENABLED', 'False').lower() in ('true', '1', 'yes')
STAFF_INVOICES_ENABLED = os.environ.get('STAFF_INVOICES_ENABLED', 'False').lower() in ('true', '1', 'yes')
STAFF_TASKS_ENABLED = os.environ.get('STAFF_TASKS_ENABLED', 'False').lower() in ('true', '1', 'yes')
STAFF_CHAT_ENABLED = os.environ.get('STAFF_CHAT_ENABLED', 'False').lower() in ('true', '1', 'yes')
STAFF_CHAT_RETENTION_DAYS = int(os.environ.get('STAFF_CHAT_RETENTION_DAYS', '365'))
STAFF_CHAT_MAX_MESSAGE_LENGTH = int(os.environ.get('STAFF_CHAT_MAX_MESSAGE_LENGTH', '4000'))
STAFF_CHAT_MAX_ATTACHMENT_BYTES = int(os.environ.get('STAFF_CHAT_MAX_ATTACHMENT_BYTES', str(5 * 1024 * 1024)))
STAFF_CHAT_ATTACHMENTS_ENABLED = os.environ.get('STAFF_CHAT_ATTACHMENTS_ENABLED', 'False').lower() in ('true', '1', 'yes')
STAFF_CHAT_SCANNER_URL = os.environ.get('STAFF_CHAT_SCANNER_URL', '')
STAFF_CHAT_CLAMAV_ENABLED = os.environ.get('STAFF_CHAT_CLAMAV_ENABLED', 'False').lower() in ('true', '1', 'yes')
STAFF_CHANGE_REQUESTS_ENABLED = os.environ.get('STAFF_CHANGE_REQUESTS_ENABLED', 'False').lower() in ('true', '1', 'yes')
CONFIG_BUNDLE_SIGNING_KEY = os.environ.get('CONFIG_BUNDLE_SIGNING_KEY', '')
STAFF_CHANGE_AUTO_ROLLBACK_ENABLED = os.environ.get('STAFF_CHANGE_AUTO_ROLLBACK_ENABLED', 'False').lower() in ('true', '1', 'yes')
CONFIG_ERROR_SPIKE_THRESHOLD = int(os.environ.get('CONFIG_ERROR_SPIKE_THRESHOLD', '10'))
STAFF_FROM_EMAIL = os.environ.get('STAFF_FROM_EMAIL', 'admin@altsan.com')
DEFAULT_FROM_EMAIL = os.environ.get('DEFAULT_FROM_EMAIL', STAFF_FROM_EMAIL)
EMAIL_BACKEND = os.environ.get('EMAIL_BACKEND', 'django.core.mail.backends.smtp.EmailBackend')
EMAIL_HOST = os.environ.get('EMAIL_HOST', '')
EMAIL_PORT = int(os.environ.get('EMAIL_PORT', '587'))
EMAIL_USE_TLS = os.environ.get('EMAIL_USE_TLS', 'True').lower() in ('true', '1', 'yes')
EMAIL_HOST_USER = os.environ.get('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.environ.get('EMAIL_HOST_PASSWORD', '')
HOSPITALITY_POS_ENABLED = os.environ.get('HOSPITALITY_POS_ENABLED', 'False').lower() in ('true', '1', 'yes')
POS_AGGREGATOR_WEBHOOK_SECRET = os.environ.get('POS_AGGREGATOR_WEBHOOK_SECRET', '')

