package campus.booking;

import static org.springframework.http.HttpStatus.*;

import campus.common.Identity;
import campus.event.EventService;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class BookingService {
  private final EventService events;
  private final BookingRepository tickets;

  BookingService(EventService events, BookingRepository tickets) {
    this.events = events;
    this.tickets = tickets;
  }

  @Transactional
  public UUID reserve(Identity who, int id) {
    var event = events.get(id, true);
    if (!event.bookable()) throw new ResponseStatusException(CONFLICT, "Registration closed.");
    if (tickets.duplicate(who, id))
      throw new ResponseStatusException(CONFLICT, "Already registered for this event.");
    if (event.remaining() == 0) throw new ResponseStatusException(CONFLICT, "Sold out.");
    return tickets.insert(who, id);
  }

  @Transactional
  public void cancel(Identity who, UUID ticket) {
    var event = tickets.lockOwned(who.id(), ticket);
    if (event.isPresent()) tickets.remove(who.id(), ticket, event.get());
    else if (!tickets.alreadyCancelled(who.id(), ticket))
      throw new ResponseStatusException(NOT_FOUND, "Ticket unavailable.");
  }

  List<Ticket> mine(Identity who) {
    return tickets.list(who.id());
  }
}
