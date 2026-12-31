package campus.faculty;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FacultyService {

    private final FacultyRepository repository;

    public FacultyService(FacultyRepository repository) {
        this.repository = repository;
    }

    public record ReviewForm(String comment) {}

    // Get pending approval requests
    public List<Map<String, Object>> pending() {
        return repository.pending();
    }

    // Get events reviewed by this faculty member
    public List<Map<String, Object>> reviewed(UUID facultyId) {
        return repository.reviewed(facultyId);
    }

    // Approve and publish an event
    @Transactional
    public void approve(
            UUID facultyId,
            int eventId,
            ReviewForm form) {

        requireReviewPermission(eventId, facultyId);

        String comment = validateComment(form, false);

        int updated = repository.approve(
            eventId,
            facultyId,
            comment
        );

        if (updated != 1) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Event cannot be approved. Check its status and schedule."
            );
        }
    }

    // Reject an event with a mandatory reason
    @Transactional
    public void reject(
            UUID facultyId,
            int eventId,
            ReviewForm form) {

        requireReviewPermission(eventId, facultyId);

        String reason = validateComment(form, true);

        int updated = repository.reject(
            eventId,
            facultyId,
            reason
        );

        if (updated != 1) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Event cannot be rejected in its current state."
            );
        }
    }

    // Validate event existence and prevent self-review
    private void requireReviewPermission(
            int eventId,
            UUID facultyId) {

        if (!repository.exists(eventId)) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Event not found."
            );
        }

        if (repository.isOwnEvent(eventId, facultyId)) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "You cannot review your own event."
            );
        }
    }

    // Validate faculty comments
    private String validateComment(
            ReviewForm form,
            boolean required) {

        String comment = form == null || form.comment() == null
            ? ""
            : form.comment().strip();

        if (required && comment.isBlank()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "A rejection reason is required."
            );
        }

        if (comment.length() > 2000) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Review comment cannot exceed 2000 characters."
            );
        }

        return comment.isEmpty() ? null : comment;
    }
}