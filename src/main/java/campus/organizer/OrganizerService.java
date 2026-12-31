package campus.organizer;

import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class OrganizerService {

    private final OrganizerRepository repository;

    public OrganizerService(OrganizerRepository repository) {
        this.repository = repository;
    }

    public record EventForm(
        String title,
        String venue,
        String category,
        String description,
        int capacity,
        OffsetDateTime startsAt,
        OffsetDateTime endsAt,
        OffsetDateTime registrationDeadline,
        String organizerName
    ) {}

    public List<Map<String, Object>> all(UUID organizerId) {
        return repository.findAll(organizerId);
    }

    @Transactional
    public int create(UUID organizerId, EventForm form) {
        validate(form);

        return repository.create(
            organizerId,
            form.title().strip(),
            form.venue().strip(),
            form.category().strip(),
            form.description().strip(),
            form.capacity(),
            form.startsAt(),
            form.endsAt(),
            form.registrationDeadline(),
            form.organizerName().strip()
        );
    }

    @Transactional
    public void update(UUID organizerId, int eventId, EventForm form) {
        validate(form);

        requireOwnership(eventId, organizerId);

        int updated = repository.update(
            eventId,
            organizerId,
            form.title().strip(),
            form.venue().strip(),
            form.category().strip(),
            form.description().strip(),
            form.capacity(),
            form.startsAt(),
            form.endsAt(),
            form.registrationDeadline(),
            form.organizerName().strip()
        );

        if (updated != 1) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "This event cannot be edited in its current state."
            );
        }
    }

    @Transactional
    public void submit(UUID organizerId, int eventId) {
        requireOwnership(eventId, organizerId);

        if (repository.submit(eventId, organizerId) != 1) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Event cannot be submitted. Check its status and schedule."
            );
        }
    }

    private void requireOwnership(int eventId, UUID organizerId) {
        if (!repository.ownsEvent(eventId, organizerId)) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Event not found."
            );
        }
    }

    private void validate(EventForm form) {

        validateText(form.title(), "Title", 150);
        validateText(form.venue(), "Venue", 200);
        validateText(form.category(), "Category", 80);
        validateText(form.description(), "Description", 5000);
        validateText(form.organizerName(), "Organizer name", 150);

        if (form.capacity() < 1 || form.capacity() > 100000) {
            throw bad("Capacity must be between 1 and 100000.");
        }

        if (form.startsAt() == null
                || form.endsAt() == null
                || form.registrationDeadline() == null) {
            throw bad("All event dates are required.");
        }

        OffsetDateTime now = OffsetDateTime.now();

        if (!form.startsAt().isAfter(now)) {
            throw bad("Event must start in the future.");
        }

        if (!form.endsAt().isAfter(form.startsAt())) {
            throw bad("End time must be after start time.");
        }

        if (!form.registrationDeadline().isAfter(now)) {
            throw bad("Registration deadline must be in the future.");
        }

        if (form.registrationDeadline().isAfter(form.startsAt())) {
            throw bad("Registration must close before or at the event start.");
        }
    }

    private void validateText(String value, String field, int maxLength) {
        if (value == null || value.isBlank()) {
            throw bad(field + " is required.");
        }

        if (value.strip().length() > maxLength) {
            throw bad(field + " cannot exceed " + maxLength + " characters.");
        }
    }

    private ResponseStatusException bad(String message) {
        return new ResponseStatusException(
            HttpStatus.BAD_REQUEST,
            message
        );
    }
}