package com.alertaperu.backend.report;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class ReportDtos {
  private ReportDtos() {}

  public record Create(@NotBlank String tipo,
      @NotBlank @Size(min = 10, max = 500) String descripcion,
      @NotBlank String fecha, @NotBlank String hora,
      @NotBlank @Size(max = 100) String distrito,
      @NotBlank @Size(max = 250) String direccion,
      @NotBlank @Pattern(regexp = "anonima|compartir") String identidad,
      @Pattern(regexp = "[+0-9 ()-]{0,20}") String telefono,
      @Email String correo, @AssertTrue boolean confirmado,
      @DecimalMin("-19.0") @DecimalMax("0.5") Double latitud,
      @DecimalMin("-82.0") @DecimalMax("-68.0") Double longitud) {}

  public record Evidence(UUID id, String nombre, String tipo, long tamano) {}

  public record Report(String code, String tipo, String descripcion, LocalDate fecha,
      LocalTime hora, String distrito, String direccion, String identidad,
      String telefono, String correo, String status, OffsetDateTime createdAt,
      OffsetDateTime attendedAt, List<Evidence> archivos, Double latitud, Double longitud) {}

  public record Summary(String code, String tipo, LocalDate fecha, String distrito,
      String status, OffsetDateTime createdAt) {}

  /** Coordenadas redondeadas a 3 decimales (~100 m) para no exponer la dirección exacta. */
  public record MapIncident(String code, String tipo, String distrito,
      LocalDate fecha, String status, Double latitud, Double longitud) {}

  public record Page(List<Summary> items, int page, int size, long total) {}
}
