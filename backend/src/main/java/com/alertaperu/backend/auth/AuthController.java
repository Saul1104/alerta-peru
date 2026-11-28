package com.alertaperu.backend.auth;

import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
  private final AuthService auth;
  public AuthController(AuthService auth) { this.auth = auth; }

  @PostMapping("/register")
  ResponseEntity<AuthDtos.CodeSent> register(@Valid @RequestBody AuthDtos.Register body) {
    return ResponseEntity.status(HttpStatus.CREATED).body(auth.register(body));
  }

  @PostMapping("/verify")
  Map<String, String> verify(@Valid @RequestBody AuthDtos.Verify body) {
    auth.verify(body);
    return Map.of("message", "Cuenta verificada");
  }

  @PostMapping("/login")
  AuthDtos.Token login(@Valid @RequestBody AuthDtos.Login body) { return auth.login(body); }

  @PostMapping("/refresh")
  AuthDtos.Token refresh(@Valid @RequestBody AuthDtos.Refresh body) { return auth.refresh(body); }

  @PostMapping("/logout")
  Map<String, String> logout(@Valid @RequestBody AuthDtos.Refresh body) {
    auth.logout(body);
    return Map.of("message", "Sesión cerrada");
  }

  @PostMapping("/recovery")
  AuthDtos.CodeSent recovery(@Valid @RequestBody AuthDtos.EmailRequest body) {
    return auth.recovery(body);
  }

  @PostMapping("/reset-password")
  Map<String, String> reset(@Valid @RequestBody AuthDtos.ResetPassword body) {
    auth.reset(body);
    return Map.of("message", "Contraseña actualizada");
  }
}
