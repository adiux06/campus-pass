package campus.booking;

import campus.common.Identity;
import java.util.*;
import org.springframework.jdbc.core.*;
import org.springframework.stereotype.Repository;

@Repository
class BookingRepository {
  private final JdbcTemplate db;

  BookingRepository(JdbcTemplate db) {
    this.db = db;
  }

  boolean duplicate(Identity who, int event) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            "select exists(select from tickets where event_id=? and (lower(trim(email))=? or"
                + " user_id=?))",
            Boolean.class,
            event,
            who.email(),
            who.id()));
  }

  UUID insert(Identity who, int event) {
    var id = UUID.randomUUID();
    db.update(
        "insert into tickets(id,event_id,email,user_id,booked_at) values(?,?,?,?,now())",
        id,
        event,
        who.email(),
        who.id());
    db.update("update events set remaining=remaining-1,updated_at=now() where id=?", event);
    return id;
  }

  Optional<Integer> lockOwned(UUID owner, UUID ticket) {
    return db
        .queryForList(
            "select e.id from events e join tickets t on t.event_id=e.id where t.id=? and"
                + " t.user_id=? for update of e",
            Integer.class,
            ticket,
            owner)
        .stream()
        .findFirst();
  }

  boolean alreadyCancelled(UUID owner, UUID ticket) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            "select exists(select from booking_history where ticket_id=? and user_id=?)",
            Boolean.class,
            ticket,
            owner));
  }

  void remove(UUID owner, UUID ticket, int event) {
    if (db.update(
            """
            with removed as (delete from tickets where id=? and user_id=? returning id,user_id,event_id,booked_at)
            insert into booking_history(ticket_id,user_id,event_id,booked_at) select * from removed
            """,
            ticket,
            owner)
        == 1)
      db.update("update events set remaining=remaining+1,updated_at=now() where id=?", event);
  }

  List<Ticket> list(UUID owner) {
    return db.query(
        """
        select t.id,t.event_id,e.title,t.booked_at,e.starts_at,null::timestamptz as cancelled_at
          from tickets t join events e on e.id=t.event_id where t.user_id=?
        union all select t.ticket_id,t.event_id,e.title,t.booked_at,e.starts_at,t.cancelled_at
          from booking_history t join events e on e.id=t.event_id where t.user_id=? order by booked_at desc
        """,
        DataClassRowMapper.newInstance(Ticket.class),
        owner,
        owner);
  }
}
