package campus.booking;

import java.time.OffsetDateTime;
import java.util.UUID;

public record Ticket(
    UUID id,
    int eventId,
    String title,
    OffsetDateTime bookedAt,
    OffsetDateTime startsAt,
    OffsetDateTime cancelledAt) {}
