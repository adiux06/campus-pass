package campus.config;

import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;

@Configuration
public class Migrations {
  @Bean
  FlywayMigrationStrategy guardedMigration(@Value("${campus.domain}") String domain) {
    return flyway -> {
      if (!domain.matches("[a-z0-9.-]+"))
        throw new IllegalStateException("Invalid university domain");
      var db = new JdbcTemplate(flyway.getConfiguration().getDataSource());
      String name = db.queryForObject("select current_database()", String.class);
      if (!Set.of("campus", "campus_phase2_test").contains(name))
        throw new IllegalStateException("Unexpected database");
      var tables =
          db.queryForList(
              "select tablename from pg_tables where schemaname='public'", String.class);
      if (!tables.isEmpty() && !tables.contains("flyway_schema_history")) {
        if (!Set.copyOf(tables).equals(Set.of("events", "tickets")))
          throw new IllegalStateException(
              "Unexpected legacy tables. Review schema before migration.");
        db.queryForList(
            "select id,title,venue,category,description,capacity,remaining from public.events limit"
                + " 0");
        db.queryForList("select id,event_id,email from public.tickets limit 0");
        if (!Boolean.TRUE.equals(
            db.queryForObject(
                """
                select exists(select 1 from pg_constraint where conrelid='public.tickets'::regclass
                  and pg_get_constraintdef(oid)='UNIQUE (event_id, email)')
                """,
                Boolean.class)))
          throw new IllegalStateException("Legacy ticket constraint missing");
        flyway.baseline();
      }
      flyway.migrate();
      if (!Boolean.TRUE.equals(
          db.queryForObject(
              "select exists(select from universities where domain=?)", Boolean.class, domain)))
        throw new IllegalStateException(
            "Domain differs from enrolled institution. Review university settings.");
    };
  }
}
