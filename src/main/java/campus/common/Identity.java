package campus.common;

import java.util.UUID;

public record Identity(UUID id, String email, int version) implements java.io.Serializable {}
