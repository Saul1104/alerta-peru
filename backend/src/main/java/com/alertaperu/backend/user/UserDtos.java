package com.alertaperu.backend.user;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class UserDtos {
  private UserDtos() {}

  public record Profile(String name, String maskedDni, String district, String email,
      String phone, boolean anonymousDefault, boolean shareContactDefault) {}
  public record UpdateProfile(@NotBlank @Size(max = 120) String name,
      @Size(max = 100) String district, @Email @NotBlank String email,
      @Size(max = 20) String phone) {}
  public record Preferences(boolean anonymousDefault, boolean shareContactDefault) {}
  public record ChangePassword(@NotBlank String currentPassword,
      @NotBlank @Size(min = 8, max = 72) String newPassword) {}
  public record DeleteAccount(@NotBlank String password, boolean confirmed) {}
  public record DeletionStatus(String scheduledAt, String purgeAfter) {}
  public record Accessibility(boolean darkMode,
      @NotBlank @Pattern(regexp = "desactivado|protanopia|deuteranopia|tritanopia")
      String daltonismo,
      @NotBlank @Pattern(regexp = "normal|grande|muy-grande") String fontSize,
      boolean highContrast, boolean reducedTransparency, boolean screenReader) {}
}
