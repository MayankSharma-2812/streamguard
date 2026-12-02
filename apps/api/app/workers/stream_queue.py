from dataclasses import dataclass
from typing import Protocol

from redis import Redis
from redis.exceptions import ResponseError


@dataclass(frozen=True)
class StreamMessage:
    message_id: str
    fields: dict[str, str]


class StreamQueue(Protocol):
    def ensure_group(self, stream: str, group: str) -> None: ...
    def publish(self, stream: str, fields: dict[str, str]) -> str: ...
    def read_group(
        self, stream: str, group: str, consumer: str, count: int = 10
    ) -> list[StreamMessage]: ...
    def ack(self, stream: str, group: str, message_id: str) -> None: ...
    def claim_pending(
        self, stream: str, group: str, consumer: str, min_idle_ms: int = 0, count: int = 10
    ) -> list[StreamMessage]: ...


class RedisStreamQueue:
    """Redis Streams consumer-group queue with pending message recovery."""

    def __init__(self, client: Redis) -> None:
        self.client = client

    def ensure_group(self, stream: str, group: str) -> None:
        try:
            self.client.xgroup_create(name=stream, groupname=group, id="0", mkstream=True)
        except ResponseError as exc:
            if "BUSYGROUP" not in str(exc):
                raise

    def publish(self, stream: str, fields: dict[str, str]) -> str:
        msg_id = self.client.xadd(stream, fields)  # type: ignore[arg-type]
        return msg_id.decode() if isinstance(msg_id, bytes) else str(msg_id)

    def read_group(
        self, stream: str, group: str, consumer: str, count: int = 10
    ) -> list[StreamMessage]:
        raw = self.client.xreadgroup(
            groupname=group,
            consumername=consumer,
            streams={stream: ">"},
            count=count,
            block=0,
        )
        return self._parse_entries(raw)

    def ack(self, stream: str, group: str, message_id: str) -> None:
        self.client.xack(stream, group, message_id)

    def claim_pending(
        self, stream: str, group: str, consumer: str, min_idle_ms: int = 0, count: int = 10
    ) -> list[StreamMessage]:
        res = self.client.xautoclaim(
            name=stream,
            groupname=group,
            consumername=consumer,
            min_idle_time=min_idle_ms,
            start_id="0-0",
            count=count,
        )
        # redis-py returns (next_start_id, [(msg_id, fields), ...], deleted_ids)
        entries = res[1] if isinstance(res, (list, tuple)) and len(res) > 1 else []
        out: list[StreamMessage] = []
        for msg_id, fields in entries:
            out.append(self._decode_item(msg_id, fields))
        return out

    def _parse_entries(self, raw: object) -> list[StreamMessage]:
        if not raw or not isinstance(raw, list):
            return []
        out: list[StreamMessage] = []
        for _stream_name, entries in raw:
            for msg_id, fields in entries:
                out.append(self._decode_item(msg_id, fields))
        return out

    @staticmethod
    def _decode_item(msg_id: object, fields: dict) -> StreamMessage:
        mid = msg_id.decode() if isinstance(msg_id, bytes) else str(msg_id)
        decoded = {
            (k.decode() if isinstance(k, bytes) else str(k)): (
                v.decode() if isinstance(v, bytes) else str(v)
            )
            for k, v in fields.items()
        }
        return StreamMessage(message_id=mid, fields=decoded)
