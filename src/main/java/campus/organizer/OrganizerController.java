package campus.organizer;

import campus.common.Identity;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/organizer/events")
public class OrganizerController {

    private final OrganizerService service;

    public OrganizerController(OrganizerService service) {
        this.service = service;
    }

    // Get all events belonging to the logged-in organizer
    @GetMapping
    public List<Map<String, Object>> all(
            @AuthenticationPrincipal Identity identity) {

        return service.all(identity.id());
    }

    // Create a new draft event
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Integer> create(
            @AuthenticationPrincipal Identity identity,
            @RequestBody OrganizerService.EventForm form) {

        int id = service.create(identity.id(), form);

        return Map.of("id", id);
    }

    // Update an existing event
    @PutMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void update(
            @AuthenticationPrincipal Identity identity,
            @PathVariable int id,
            @RequestBody OrganizerService.EventForm form) {

        service.update(identity.id(), id, form);
    }

    // Submit an event for faculty approval
    @PostMapping("/{id}/submit")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void submit(
            @AuthenticationPrincipal Identity identity,
            @PathVariable int id) {

        service.submit(identity.id(), id);
    }
}