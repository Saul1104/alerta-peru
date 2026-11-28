package com.alertaperu.backend.auth;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AuthDtos {
  private AuthDtos() {}

  public record Register(@NotBlank @Size(max = 120) String name,
      @Pattern(regexp = "\\d{8}") String dni, @Email @NotBlank String email,
      @NotBlank @Size(min = 8, max = 72) String password,
      @AssertTrue boolean acceptPolicy) {}
  public record Verify(@Email @NotBlank String email,
      @Pattern(regexp = "\\d{6}") String code) {}
  public record Login(@Email @NotBlank String email, @NotBlank String password) {}
  public record EmailRequest(@Email @NotBlank String email) {}
  public record ResetPassword(@Email @NotBlank String email,
      @Pattern(regexp = "\\d{6}") String code,
      @NotBlank @Size(min = 8, max = 72) String newPassword) {}
  public record Token(String accessToken, String refreshToken, String tokenType, int expiresIn) {}
  public record Refresh(@NotBlank String refreshToken) {}
  public record CodeSent(String message, String localCode) {}
}
