package campus;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import campus.booking.BookingService;
import campus.common.Identity;
import campus.user.Users;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest(
    properties = {
      "spring.datasource.url=jdbc:postgresql://127.0.0.1:55483/campus_phase2_test",
      "spring.flyway.url=jdbc:postgresql://127.0.0.1:55483/campus_phase2_test"
    })
@AutoConfigureMockMvc(
    print = org.springframework.boot.test.autoconfigure.web.servlet.MockMvcPrint.NONE)
@EnabledIfEnvironmentVariable(named = "PHASE2_ISOLATED", matches = "yes")
class PlatformTest {
  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcTemplate db;
  @Autowired Users users;
  @Autowired BookingService service;
  final String pass = UUID.randomUUID().toString();
  final String auth = "/api/auth/";

  @BeforeEach
  void guard() {
    assertEquals(
        "campus_phase2_test", db.queryForObject("select current_database()", String.class));
    assertEquals(55483, db.queryForObject("select inet_server_port()", Integer.class));
  }

  Map<String, Object> form(String name) {
    return new HashMap<>(
        Map.of(
            "email",
            name + "@example.edu",
            "rollNumber",
            name,
            "password",
            pass,
            "confirmPassword",
            pass,
            "details",
            Map.of(
                "fullName",
                "Demo Student",
                "department",
                "Engineering",
                "branch",
                "CSE",
                "graduationYear",
                2030)));
  }

  MvcResult send(MockHttpServletRequestBuilder b, Object body, int status) throws Exception {
    return mvc.perform(
            b.with(csrf()).contentType("application/json").content(json.writeValueAsBytes(body)))
        .andExpect(status().is(status))
        .andReturn();
  }

  String token(String name, String kind) throws Exception {
    try (var paths = Files.list(Path.of(System.getenv("CAMPUS_PREVIEW")))) {
      for (Path p : paths.toList()) {
        var lines = Files.readAllLines(p);
        if (lines.getFirst().equals(name + "@example.edu")
            && lines.getLast().contains("/" + kind + "?")) {
          Files.delete(p);
          return lines.getLast().split("token=")[1];
        }
      }
    }
    throw new AssertionError("Preview missing");
  }

  MockHttpSession login(String name, String password, int status) throws Exception {
    return (MockHttpSession)
        send(
                post(auth + "login"),
                Map.of("email", name + "@example.edu", "password", password),
                status)
            .getRequest()
            .getSession(false);
  }

  MockHttpSession register(String name) throws Exception {
    send(post(auth + "register"), form(name), 201);
    send(post(auth + "verify-email"), Map.of("token", token(name, "verify")), 200);
    return login(name, pass, 200);
  }

  @Test
  void validationAndRoles() throws Exception {
    var f = form("invalid");
    f.put("email", "demo@other.edu");
    send(post(auth + "register"), f, 400);
    f = form("invalid");
    f.put("password", "short");
    f.put("confirmPassword", "short");
    send(post(auth + "register"), f, 400);
    f = form("invalid");
    f.put("roles", List.of("ADMIN"));
    send(post(auth + "register"), f, 400);
    var s = register("student");
    mvc.perform(get(auth + "me").session(s)).andExpect(jsonPath("$.roles[0]").value("STUDENT"));
    send(patch("/api/users/me").session(s), Map.of("roles", List.of("ADMIN")), 400);
    send(patch("/api/users/me").session(s), form("student").get("details"), 200);
    f = form("student");
    f.put("rollNumber", "different");
    send(post(auth + "register"), f, 409);
    f = form("other");
    f.put("rollNumber", "STUDENT");
    send(post(auth + "register"), f, 409);
    assertTrue(users.find("other@example.edu").isEmpty());
    mvc.perform(post(auth + "logout").session(s)).andExpect(status().isForbidden());
    send(post(auth + "logout").session(s), Map.of(), 200);
    assertTrue(s.isInvalid());
  }

  @Test
  void verifyResetAndRevoke() throws Exception {
    var email = Map.of("email", "resetuser@example.edu");
    send(post(auth + "register"), form("resetuser"), 201);
    login("resetuser", pass, 403);
    var old = Map.of("token", token("resetuser", "verify"));
    db.update(
        "update email_verification_tokens set expires_at=now()-interval '1 hour' where"
            + " user_id=(select id from users where email='resetuser@example.edu')");
    send(post(auth + "verify-email"), old, 400);
    send(post(auth + "resend-verification"), email, 200);
    var active = Map.of("token", token("resetuser", "verify"));
    send(post(auth + "verify-email"), active, 200);
    send(post(auth + "verify-email"), active, 400);
    var s = login("resetuser", pass, 200);
    send(post(auth + "forgot-password"), Map.of("email", "missing@example.edu"), 200);
    send(post(auth + "forgot-password"), email, 200);
    var next = UUID.randomUUID().toString();
    var reset =
        Map.of("password", next, "confirmPassword", next, "token", token("resetuser", "reset"));
    send(post(auth + "reset-password"), reset, 200);
    send(post(auth + "reset-password"), reset, 400);
    mvc.perform(get(auth + "me").session(s)).andExpect(status().isUnauthorized());
    login("resetuser", pass, 401);
    login("resetuser", next, 200);
  }

  @Test
  void ticketOwnership() throws Exception {
    String path = "/api/events/1/tickets";
    send(post(path), Map.of(), 401);
    var a = register("owner");
    var b = register("stranger");
    var result = send(post(path).session(a), Map.of("email", "stranger@example.edu"), 201);
    String id = json.readTree(result.getResponse().getContentAsString()).get("id").asText();
    send(post(path).session(a), Map.of(), 409);
    mvc.perform(get("/api/tickets/me").session(b)).andExpect(jsonPath("$").isEmpty());
    send(delete("/api/tickets/" + id).session(b), Map.of(), 404);
    assertEquals(39, remaining(1));
    var secondDevice = login("owner", pass, 200);
    mvc.perform(get("/api/tickets/me").session(secondDevice))
        .andExpect(jsonPath("$[0].id").value(id));
    for (int i = 0; i < 2; i++) send(delete("/api/tickets/" + id).session(a), Map.of(), 204);
    assertEquals(40, remaining(1));
    mvc.perform(get("/api/tickets/me").session(a))
        .andExpect(jsonPath("$[0].cancelledAt").isNotEmpty());
  }

  int remaining(int id) {
    return db.queryForObject("select remaining from events where id=?", Integer.class, id);
  }

  @Test
  void migration() throws Exception {
    mvc.perform(get("/api/events/3")).andExpect(status().isOk());
    if ("yes".equals(System.getenv("LEGACY_FIXTURE"))) {
      var s = register("legacy");
      mvc.perform(get("/api/tickets/me").session(s)).andExpect(jsonPath("$").isEmpty());
      assertEquals(23, remaining(3));
      assertEquals(
          1,
          db.queryForObject("select count(*) from tickets where user_id is null", Integer.class));
    } else assertEquals(24, remaining(3));
  }

  @Test
  void csrfAndRevocation() throws Exception {
    mvc.perform(get(auth + "csrf"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.domain").value("example.edu"))
        .andExpect(jsonPath("$.token").isString());
    var s = register("suspended");
    db.update("update users set status='DISABLED' where email='suspended@example.edu'");
    mvc.perform(get("/api/users/me").session(s)).andExpect(status().isUnauthorized());
    login("suspended", pass, 401);
  }

  @Test
  void loginThrottle() throws Exception {
    for (int i = 0; i < 6; i++) login("locked", pass, 401);
    login("locked", pass, 429);
  }

  @Test
  void race() throws Exception {
    db.update(
        "insert into events(id,title,venue,category,description,capacity,remaining)"
            + " values(99,'Race','Lab','Test','Test',1,1)");
    var gate = new CyclicBarrier(2);
    try (var pool = Executors.newFixedThreadPool(2)) {
      List<Future<Integer>> results = new ArrayList<>();
      for (String name : List.of("racea", "raceb")) {
        register(name);
        var u = users.find(name + "@example.edu").orElseThrow();
        results.add(
            pool.submit(
                () -> {
                  gate.await(10, TimeUnit.SECONDS);
                  try {
                    service.reserve(new Identity(u.id(), u.email(), 0), 99);
                    return 201;
                  } catch (ResponseStatusException e) {
                    return e.getStatusCode().value();
                  }
                }));
      }
      assertEquals(Set.of(201, 409), Set.of(results.get(0).get(), results.get(1).get()));
    }
    assertEquals(0, remaining(99));
    assertEquals(
        1, db.queryForObject("select count(*) from tickets where event_id=99", Integer.class));
  }
}
