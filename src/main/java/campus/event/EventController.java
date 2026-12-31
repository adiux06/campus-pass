package campus.event;

import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/events")
class EventController {
  private final EventService service;

  EventController(EventService service) {
    this.service = service;
  }

  @GetMapping
  List<Event> all() {
    return service.all();
  }

  @GetMapping("/{id}")
  Event one(@PathVariable int id) {
    return service.get(id, false);
  }
}
