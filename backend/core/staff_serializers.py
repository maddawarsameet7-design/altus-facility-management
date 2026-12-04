from rest_framework import serializers
from .models import WorkerProfile


def mask_phone(phone):
    if not phone:
        return ''
    s = str(phone)
    if len(s) <= 4:
        return '*' * len(s)
    return '*' * (len(s) - 4) + s[-4:]


def mask_account(account):
    if not account:
        return ''
    s = str(account)
    if len(s) <= 4:
        return '*' * len(s)
    return '*' * (len(s) - 4) + s[-4:]


def mask_ifsc(ifsc):
    if not ifsc:
        return ''
    s = str(ifsc)
    if len(s) <= 4:
        return '*' * len(s)
    return s[:4] + '*' * (len(s) - 4)


class StaffWorkerMaskedSerializer(serializers.ModelSerializer):
    """
    Default masked serializer for WorkerProfile in Altsan Console.
    Never exposes raw phone, bank account, IFSC, compensation rate,
    ID document URLs, or profile photo URLs.
    """
    user_id = serializers.UUIDField(source='user.id', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    full_name = serializers.CharField(source='user.get_full_name', read_only=True)
    phone_masked = serializers.SerializerMethodField()
    bank_account_masked = serializers.SerializerMethodField()
    bank_ifsc_masked = serializers.SerializerMethodField()
    compensation_rate_masked = serializers.SerializerMethodField()
    has_id_document = serializers.SerializerMethodField()
    has_profile_photo = serializers.SerializerMethodField()

    class Meta:
        model = WorkerProfile
        fields = [
            'id',
            'user_id',
            'username',
            'full_name',
            'verification_status',
            'pipeline_status',
            'category',
            'average_rating',
            'home_area',
            'home_pincode',
            'new_device_approved',
            'last_login_at',
            'id_document_expiry',
            'phone_masked',
            'bank_account_masked',
            'bank_ifsc_masked',
            'compensation_rate_masked',
            'has_id_document',
            'has_profile_photo',
        ]

    def get_phone_masked(self, obj):
        return mask_phone(obj.phone)

    def get_bank_account_masked(self, obj):
        return mask_account(obj.bank_account_number)

    def get_bank_ifsc_masked(self, obj):
        return mask_ifsc(obj.bank_ifsc)

    def get_compensation_rate_masked(self, obj):
        return '***' if obj.compensation_rate is not None else ''

    def get_has_id_document(self, obj):
        return bool(obj.id_document)

    def get_has_profile_photo(self, obj):
        return bool(obj.profile_photo)

