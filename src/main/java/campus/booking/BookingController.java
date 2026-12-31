package campus.booking;

import campus.common.Identity;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class BookingController {
  private final BookingService service;

  BookingController(BookingService service) {
    this.service = service;
  }

  @PostMapping("/events/{id}/tickets")
  @ResponseStatus(HttpStatus.CREATED)
  Map<String, Object> reserve(@AuthenticationPrincipal Identity who, @PathVariable int id) {
    return Map.of("id", service.reserve(who, id), "eventId", id);
  }

  @GetMapping("/tickets/me")
  List<Ticket> mine(@AuthenticationPrincipal Identity who) {
    return service.mine(who);
  }

  @DeleteMapping("/tickets/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void cancel(@AuthenticationPrincipal Identity who, @PathVariable UUID id) {
    service.cancel(who, id);
  }
}
