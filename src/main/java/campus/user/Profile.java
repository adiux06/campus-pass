package campus.user;

import java.util.*;

public record Profile(
    UUID id,
    String email,
    String fullName,
    String rollNumber,
    String department,
    String branch,
    int graduationYear,
    String domain,
    boolean verified,
    List<String> roles) {}
