from django.urls import re_path
from . import consumers

websocket_urlpatterns = [
    re_path(r'ws/chat/(?P<request_id>[^/]+)/$', consumers.ChatConsumer.as_asgi()),
    re_path(r'ws/location/(?P<worker_id>[^/]+)/$', consumers.LocationConsumer.as_asgi()),
    re_path(r'ws/staff/chat/(?P<channel_id>[^/]+)/$', consumers.StaffChatConsumer.as_asgi()),
    re_path(r'ws/pos/kds/(?P<society_id>[^/]+)/$', consumers.POSKDSConsumer.as_asgi()),
]
