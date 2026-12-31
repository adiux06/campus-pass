package campus.user;

import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProfileService {
  private final Users users;
  private final String domain;

  ProfileService(Users users, @Value("${campus.domain}") String domain) {
    this.users = users;
    this.domain = domain;
  }

  public Profile get(UUID id) {
    return users.profile(id);
  }

  @Transactional
  public Profile edit(UUID id, StudentDetails details) {
    users.edit(id, details, domain);
    return get(id);
  }
}
