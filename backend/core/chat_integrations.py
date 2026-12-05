"""
Documented extension point for future external messaging integrations
(e.g., WhatsApp Business API). Not implemented in this phase.
"""


class ExternalMessagingProvider:
    """Interface for future outbound/inbound messaging bridge (e.g., WhatsApp Business)."""

    def send_message(self, recipient: str, body: str, metadata: dict | None = None) -> dict:
        raise NotImplementedError("WhatsApp Business integration is not enabled in this release.")

    def verify_webhook(self, headers: dict, raw_body: bytes) -> bool:
        raise NotImplementedError("WhatsApp Business integration is not enabled in this release.")

