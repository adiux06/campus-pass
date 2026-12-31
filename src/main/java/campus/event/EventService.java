package campus.event;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class EventService {
  private final EventRepository events;

  EventService(EventRepository events) {
    this.events = events;
  }

  List<Event> all() {
    return events.all();
  }

  public Event get(int id, boolean lock) {
    return events
        .one(id, lock)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event unavailable."));
  }
}
