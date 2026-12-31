package campus.security;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class Limits {
  private record Window(long end, int count) {}

  private final Map<String, Window> counters = new HashMap<>();

  public synchronized void check(String key, int max) {
    long now = System.currentTimeMillis();
    if (counters.size() >= 10000) counters.values().removeIf(w -> w.end <= now);
    Window w = counters.get(key);
    if (w == null || w.end <= now) w = new Window(now + 60000, 0);
    if (w.count >= max || counters.size() >= 10000)
      throw new ResponseStatusException(
          HttpStatus.TOO_MANY_REQUESTS, "Too many attempts. Wait a minute.");
    counters.put(key, new Window(w.end, w.count + 1));
  }
}
