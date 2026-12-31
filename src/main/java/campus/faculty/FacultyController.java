package campus.faculty;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import campus.common.Identity;

@RestController
@RequestMapping("/api/faculty/events")
public class FacultyController {

    private final FacultyService service;

    public FacultyController(FacultyService service) {
        this.service = service;
    }

    // Get all pending approval requests
    @GetMapping("/pending")
    public List<Map<String, Object>> pending() {
        return service.pending();
    }

    // Get events reviewed by the logged-in faculty member
    @GetMapping("/reviewed")
    public List<Map<String, Object>> reviewed(
            @AuthenticationPrincipal Identity identity) {

        return service.reviewed(identity.id());
    }

    // Approve and publish an event
    @PostMapping("/{id}/approve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void approve(
            @AuthenticationPrincipal Identity identity,
            @PathVariable("id") int id,
            @RequestBody(required = false)
            FacultyService.ReviewForm form) {

        service.approve(identity.id(), id, form);
    }

    // Reject an event with a reason
    @PostMapping("/{id}/reject")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reject(
            @AuthenticationPrincipal Identity identity,
            @PathVariable("id") int id,
            @RequestBody FacultyService.ReviewForm form) {

        service.reject(identity.id(), id, form);
    }
}