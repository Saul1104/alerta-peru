package com.alertaperu.backend.user;

import com.alertaperu.backend.auth.AuthDtos;
import com.alertaperu.backend.security.CurrentUser;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class UserController {
  private final UserService users;
  public UserController(UserService users) { this.users = users; }

  @GetMapping("/me")
  UserDtos.Profile me() { return users.profile(CurrentUser.id()); }

  @PatchMapping("/me")
  UserDtos.Profile update(@Valid @RequestBody UserDtos.UpdateProfile body) {
    return users.update(CurrentUser.id(), body);
  }

  @PatchMapping("/me/preferences")
  UserDtos.Profile preferences(@Valid @RequestBody UserDtos.Preferences body) {
    return users.preferences(CurrentUser.id(), body);
  }

  @GetMapping("/me/accessibility")
  UserDtos.Accessibility accessibility() {
    return users.accessibility(CurrentUser.id());
  }

  @PatchMapping("/me/accessibility")
  UserDtos.Accessibility accessibility(@Valid @RequestBody UserDtos.Accessibility body) {
    return users.accessibility(CurrentUser.id(), body);
  }

  @PostMapping("/me/password")
  Map<String, String> password(@Valid @RequestBody UserDtos.ChangePassword body) {
    users.password(CurrentUser.id(), body);
    return Map.of("message", "Contraseña actualizada");
  }

  @DeleteMapping("/me")
  UserDtos.DeletionStatus delete(@Valid @RequestBody UserDtos.DeleteAccount body) {
    return users.delete(CurrentUser.id(), body);
  }

  @PostMapping("/auth/cancel-deletion")
  Map<String, String> cancel(@Valid @RequestBody AuthDtos.Login body) {
    users.cancelDeletion(body.email(), body.password());
    return Map.of("message", "Eliminación cancelada");
  }
}
