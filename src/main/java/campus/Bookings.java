package campus;

import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api")
public class Bookings {
    record Event(int id, String title, String venue, String category, String description, int remaining) {}
    record Booking(String email) {}
    record Ticket(UUID id, int eventId) {}
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private final JdbcTemplate db;
    public Bookings(JdbcTemplate db) { this.db = db; }

    @GetMapping("/events")
    public List<Event> events() {
        return db.query("SELECT * FROM events ORDER BY id", (row, index) ->
            new Event(row.getInt("id"), row.getString("title"), row.getString("venue"),
                row.getString("category"), row.getString("description"), row.getInt("remaining")));
    }

    @PostMapping("/events/{id}/tickets")
    @ResponseStatus(CREATED)
    @Transactional
    public Ticket reserve(@PathVariable int id, @RequestBody Booking booking) {
        String email = booking.email() == null ? "" : booking.email().strip().toLowerCase(Locale.ROOT);
        if (email.length() > 254 || !EMAIL.matcher(email).matches())
            throw new ResponseStatusException(BAD_REQUEST, "Enter a valid email address.");
        var seats = db.queryForList("SELECT remaining FROM events WHERE id=? FOR UPDATE", Integer.class, id);
        if (seats.isEmpty()) throw new ResponseStatusException(NOT_FOUND, "Event unavailable.");
        boolean duplicate = Boolean.TRUE.equals(db.queryForObject(
            "SELECT EXISTS(SELECT 1 FROM tickets WHERE event_id=? AND email=?)", Boolean.class, id, email));
        if (duplicate) throw new ResponseStatusException(CONFLICT, "This email already has a ticket.");
        if (seats.getFirst() == 0) throw new ResponseStatusException(CONFLICT, "Sold out.");
        UUID ticket = UUID.randomUUID();
        db.update("INSERT INTO tickets(id,event_id,email) VALUES (?,?,?)", ticket, id, email);
        db.update("UPDATE events SET remaining=remaining-1 WHERE id=?", id);
        return new Ticket(ticket, id);
    }

    @DeleteMapping("/tickets/{ticket}")
    @ResponseStatus(NO_CONTENT)
    @Transactional
    public void cancel(@PathVariable UUID ticket) {
        var events = db.queryForList("SELECT e.id FROM events e JOIN tickets t ON e.id=t.event_id WHERE t.id=? FOR UPDATE OF e", Integer.class, ticket);
        if (!events.isEmpty() && db.update("DELETE FROM tickets WHERE id=?", ticket) == 1)
            db.update("UPDATE events SET remaining=remaining+1 WHERE id=?", events.getFirst());
    }

    @ExceptionHandler(ResponseStatusException.class)
    public org.springframework.http.ResponseEntity<?> problem(ResponseStatusException error) {
        return org.springframework.http.ResponseEntity.status(error.getStatusCode())
            .body(java.util.Map.of("message", error.getReason()));
    }
}
