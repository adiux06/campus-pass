package campus.event;

import java.util.*;
import org.springframework.jdbc.core.*;
import org.springframework.stereotype.Repository;

@Repository
public class EventRepository {
  private final JdbcTemplate db;

  EventRepository(JdbcTemplate db) {
    this.db = db;
  }

  private static final String SELECT =
      """
      select *, status='PUBLISHED' and (registration_deadline is null or registration_deadline>clock_timestamp())
      and (starts_at is null or starts_at>clock_timestamp()) as bookable
      from events where status in ('PUBLISHED','CANCELLED','CLOSED')
      """;
  private final RowMapper<Event> mapper = DataClassRowMapper.newInstance(Event.class);

  public List<Event> all() {
    return db.query(SELECT + " order by id", mapper);
  }

  public Optional<Event> one(int id, boolean lock) {
    return db.query(SELECT + " and id=?" + (lock ? " for update" : ""), mapper, id).stream()
        .findFirst();
  }
}
