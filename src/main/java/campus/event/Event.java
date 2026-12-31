package campus.event;

import java.time.OffsetDateTime;

public record Event(
    int id,
    String title,
    String venue,
    String category,
    String description,
    int remaining,
    OffsetDateTime startsAt,
    OffsetDateTime endsAt,
    OffsetDateTime registrationDeadline,
    String organizerName,
    String imageRef,
    String status,
    boolean bookable) {}
