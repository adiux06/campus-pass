package campus.exception;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Map;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.*;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
public class Errors {
  public static ResponseStatusException bad(String message) {
    return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
  }

  public static void reject(HttpServletResponse res, int status, String message)
      throws IOException {
    res.setStatus(status);
    res.setContentType("application/json");
    res.getWriter().write("{\"status\":" + status + ",\"message\":\"" + message + "\"}");
  }

  @ExceptionHandler(Exception.class)
  ResponseEntity<?> handle(Exception e) {
    int code = 500;
    String message = "Request failed. Please try again.";
    if (e instanceof ResponseStatusException r) {
      code = r.getStatusCode().value();
      message = r.getReason();
    } else if (e instanceof DuplicateKeyException) {
      code = 409;
      message = "Email, roll number or booking already registered.";
    } else if (e instanceof org.springframework.http.converter.HttpMessageNotReadableException) {
      code = 400;
      message = "Invalid or unexpected fields.";
    } else if (e instanceof MethodArgumentNotValidException) {
      code = 400;
      message = "Check the required fields and their lengths.";
    } else if (e instanceof ErrorResponse r) {
      code = r.getStatusCode().value();
      message = "Invalid request.";
    }
    return ResponseEntity.status(code).body(Map.of("status", code, "message", message));
  }
}
