package campus.organizer;

import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class OrganizerRepository {

    private final JdbcTemplate db;

    public OrganizerRepository(JdbcTemplate db) {
        this.db = db;
    }

    // Retrieve events belonging to the organizer
    public List<Map<String, Object>> findAll(UUID organizerId) {
        return db.queryForList("""
            SELECT id, title, venue, category, description,
                   capacity, remaining, status, starts_at,
                   ends_at, registration_deadline, organizer_name,
                   image_ref, review_comment, submitted_at,
                   reviewed_at, created_at, updated_at
            FROM events
            WHERE organizer_id = ?
            ORDER BY created_at DESC
            """, organizerId);
    }

    // Create a new event as a draft
    public Integer create(
            UUID organizerId,
            String title,
            String venue,
            String category,
            String description,
            int capacity,
            OffsetDateTime startsAt,
            OffsetDateTime endsAt,
            OffsetDateTime registrationDeadline,
            String organizerName) {

        return db.queryForObject("""
            INSERT INTO events (
                organizer_id, title, venue, category,
                description, capacity, remaining,
                starts_at, ends_at, registration_deadline,
                organizer_name, status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'DRAFT')
            RETURNING id
            """,
            Integer.class,
            organizerId,
            title,
            venue,
            category,
            description,
            capacity,
            capacity,
            startsAt,
            endsAt,
            registrationDeadline,
            organizerName);
    }

    // Edit an owned draft or rejected event
    public int update(
            int eventId,
            UUID organizerId,
            String title,
            String venue,
            String category,
            String description,
            int capacity,
            OffsetDateTime startsAt,
            OffsetDateTime endsAt,
            OffsetDateTime registrationDeadline,
            String organizerName) {

        return db.update("""
            UPDATE events
            SET title = ?,
                venue = ?,
                category = ?,
                description = ?,
                capacity = ?,
                remaining = ?,
                starts_at = ?,
                ends_at = ?,
                registration_deadline = ?,
                organizer_name = ?,
                updated_at = now()
            WHERE id = ?
              AND organizer_id = ?
              AND status IN ('DRAFT', 'REJECTED')
              AND capacity = remaining
            """,
            title,
            venue,
            category,
            description,
            capacity,
            capacity,
            startsAt,
            endsAt,
            registrationDeadline,
            organizerName,
            eventId,
            organizerId);
    }

    // Submit an event for faculty approval
    public int submit(int eventId, UUID organizerId) {
        return db.update("""
            UPDATE events
            SET status = 'PENDING_APPROVAL',
                submitted_at = now(),
                reviewed_by = NULL,
                reviewed_at = NULL,
                review_comment = NULL,
                updated_at = now()
            WHERE id = ?
              AND organizer_id = ?
              AND status IN ('DRAFT', 'REJECTED')
              AND registration_deadline > now()
              AND starts_at > now()
            """,
            eventId,
            organizerId);
    }

    // Check event ownership
    public boolean ownsEvent(int eventId, UUID organizerId) {
        return Boolean.TRUE.equals(
            db.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM events
                    WHERE id = ? AND organizer_id = ?
                )
                """,
                Boolean.class,
                eventId,
                organizerId)
        );
    }
}