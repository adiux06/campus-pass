package campus.faculty;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class FacultyRepository {

    private final JdbcTemplate db;

    public FacultyRepository(JdbcTemplate db) {
        this.db = db;
    }

    // List events waiting for faculty approval
    public List<Map<String, Object>> pending() {
        return db.queryForList("""
            SELECT
                e.id,
                e.title,
                e.venue,
                e.category,
                e.description,
                e.capacity,
                e.status,
                e.starts_at,
                e.ends_at,
                e.registration_deadline,
                e.organizer_name,
                e.organizer_id,
                e.submitted_at,
                u.full_name AS submitted_by
            FROM events e
            JOIN users u ON u.id = e.organizer_id
            WHERE e.status = 'PENDING_APPROVAL'
            ORDER BY e.submitted_at ASC
            """);
    }

    // Approve an event and publish it
    public int approve(
            int eventId,
            UUID facultyId,
            String comment) {

        return db.update("""
            UPDATE events
            SET status = 'PUBLISHED',
                reviewed_by = ?,
                reviewed_at = now(),
                review_comment = ?,
                updated_at = now()
            WHERE id = ?
              AND status = 'PENDING_APPROVAL'
              AND organizer_id <> ?
              AND registration_deadline > now()
              AND starts_at > now()
            """,
            facultyId,
            comment,
            eventId,
            facultyId
        );
    }

    // Reject an event with a reason
    public int reject(
            int eventId,
            UUID facultyId,
            String reason) {

        return db.update("""
            UPDATE events
            SET status = 'REJECTED',
                reviewed_by = ?,
                reviewed_at = now(),
                review_comment = ?,
                updated_at = now()
            WHERE id = ?
              AND status = 'PENDING_APPROVAL'
              AND organizer_id <> ?
            """,
            facultyId,
            reason,
            eventId,
            facultyId
        );
    }

    // Check whether an event exists
    public boolean exists(int eventId) {
        return Boolean.TRUE.equals(
            db.queryForObject("""
                SELECT EXISTS (
                    SELECT 1
                    FROM events
                    WHERE id = ?
                )
                """,
                Boolean.class,
                eventId
            )
        );
    }

    // Prevent faculty from reviewing their own events
    public boolean isOwnEvent(
            int eventId,
            UUID facultyId) {

        return Boolean.TRUE.equals(
            db.queryForObject("""
                SELECT EXISTS (
                    SELECT 1
                    FROM events
                    WHERE id = ?
                      AND organizer_id = ?
                )
                """,
                Boolean.class,
                eventId,
                facultyId
            )
        );
    }

    // List events previously reviewed by this faculty member
    public List<Map<String, Object>> reviewed(UUID facultyId) {
        return db.queryForList("""
            SELECT
                id,
                title,
                venue,
                category,
                organizer_name,
                status,
                submitted_at,
                reviewed_at,
                review_comment
            FROM events
            WHERE reviewed_by = ?
            ORDER BY reviewed_at DESC
            """,
            facultyId
        );
    }
}