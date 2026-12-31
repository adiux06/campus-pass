package campus.auth;

import static campus.exception.Errors.bad;

import java.security.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
class Tokens {
  enum Kind {
    VERIFY("email_verification_tokens", 1440, "verify"),
    RESET("password_reset_tokens", 20, "reset");
    final String table, path;
    final int minutes;

    Kind(String table, int minutes, String path) {
      this.table = table;
      this.minutes = minutes;
      this.path = path;
    }
  }

  private final JdbcTemplate db;
  private final SecureRandom random = new SecureRandom();

  Tokens(JdbcTemplate db) {
    this.db = db;
  }

  private String digest(String raw) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256")
                  .digest(raw.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }

  String issue(UUID id, Kind kind) {
    byte[] bytes = new byte[32];
    random.nextBytes(bytes);
    String token = HexFormat.of().formatHex(bytes);
    db.update(
        "insert into "
            + kind.table
            + "(user_id,token_hash,expires_at) values(?,?,now()+? * interval '1 minute') on"
            + " conflict(user_id) do update set"
            + " token_hash=excluded.token_hash,expires_at=excluded.expires_at",
        id,
        digest(token),
        kind.minutes);
    return token;
  }

  UUID consume(String raw, Kind kind) {
    return db
        .queryForList(
            "delete from "
                + kind.table
                + " where token_hash=? and expires_at>now() returning user_id",
            UUID.class,
            digest(raw))
        .stream()
        .findFirst()
        .orElseThrow(() -> bad("Invalid or expired link."));
  }
}
