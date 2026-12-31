package campus.user;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class Users {
  private final JdbcTemplate db;

  public Users(JdbcTemplate db) {
    this.db = db;
  }

  public record Account(UUID id, String email, String hash, String status, int version) {}

  public Optional<Account> find(String email) {
    return db
        .query(
            "select * from users where email=?",
            (r, i) ->
                new Account(
                    r.getObject("id", UUID.class),
                    email,
                    r.getString("password_hash"),
                    r.getString("status"),
                    r.getInt("session_version")),
            email)
        .stream()
        .findFirst();
  }

  public boolean active(UUID id, int version) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            "select exists(select from users where id=? and session_version=? and status='ACTIVE')",
            Boolean.class,
            id,
            version));
  }

  public List<String> roles(UUID id) {
    return db.queryForList(
        "select role from user_roles where user_id=? order by role", String.class, id);
  }

  private Integer department(String domain, String name) {
    return db.queryForObject(
        """
        insert into departments(university_id,name) select id,? from universities where domain=?
        on conflict(university_id,name) do update set name=excluded.name returning id
        """,
        Integer.class,
        name.strip(),
        domain);
  }

  public UUID create(String email, String hash, String roll, StudentDetails d, String domain) {
    UUID id = UUID.randomUUID();
    db.update(
        "insert into users(id,email,password_hash,full_name) values(?,?,?,?)",
        id,
        email,
        hash,
        d.fullName().strip());
    db.update("insert into user_roles values(?,'STUDENT')", id);
    db.update(
        "insert into student_profiles values(?,?,?,?,?)",
        id,
        roll,
        department(domain, d.department()),
        d.branch().strip(),
        d.graduationYear());
    return id;
  }

  public void edit(UUID id, StudentDetails d, String domain) {
    db.update("update users set full_name=?,updated_at=now() where id=?", d.fullName().strip(), id);
    db.update(
        "update student_profiles set department_id=?,branch=?,graduation_year=? where user_id=?",
        department(domain, d.department()),
        d.branch().strip(),
        d.graduationYear(),
        id);
  }

  public Profile profile(UUID id) {
    var roles = roles(id);
    return db.queryForObject(
        """
        select u.email,u.full_name,s.roll_number,d.name,s.branch,s.graduation_year,v.domain,u.verified_at is not null
        from users u join student_profiles s on s.user_id=u.id join departments d on d.id=s.department_id
        join universities v on v.id=d.university_id where u.id=?
        """,
        (r, i) ->
            new Profile(
                id,
                r.getString(1),
                r.getString(2),
                r.getString(3),
                r.getString(4),
                r.getString(5),
                r.getInt(6),
                r.getString(7),
                r.getBoolean(8),
                roles),
        id);
  }

  public int verify(UUID id) {
    return db.update(
        "update users set verified_at=now(),updated_at=now(),status='ACTIVE' where id=? and"
            + " status='PENDING'",
        id);
  }

  public int reset(UUID id, String hash) {
    return db.update(
        "update users set password_hash=?,session_version=session_version+1,updated_at=now() where"
            + " id=? and status='ACTIVE'",
        hash,
        id);
  }
}
