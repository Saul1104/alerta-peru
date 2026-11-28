package com.alertaperu.backend.report;

import com.alertaperu.backend.api.ApiException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class ReportService {
  private static final Set<String> TYPES = Set.of("Robo o asalto", "Accidente de tránsito",
    "Incendio", "Emergencia médica", "Violencia o agresión",
    "Peligro en la vía pública", "Otro");
  private static final Set<String> MIME = Set.of("image/jpeg", "image/png", "image/webp",
    "application/pdf");
  private final ReportRepository reports;
  public ReportService(ReportRepository reports) { this.reports = reports; }

  @Transactional
  public ReportDtos.Report create(UUID userId, ReportDtos.Create request) {
    UUID id = UUID.randomUUID();
    String code = "AP-" + java.time.Year.now() + "-"
      + id.toString().replace("-", "").substring(0, 16).toUpperCase();
    var row = candidate(id, code, userId, request, OffsetDateTime.now(ZoneOffset.UTC));
    reports.create(row);
    return detail(row);
  }

  private ReportRepository.Row candidate(UUID id, String code, UUID userId,
      ReportDtos.Create request, OffsetDateTime createdAt) {
    if (!TYPES.contains(request.tipo())) throw bad("Tipo de incidente inválido");
    LocalDate date = parseDate(request.fecha());
    LocalTime time = parseTime(request.hora());
    if ((request.latitud() == null) != (request.longitud() == null)) {
      throw bad("Ubicación incompleta: envía latitud y longitud");
    }
    if (LocalDateTime.of(date, time).isAfter(LocalDateTime.now())) {
      throw bad("La fecha del incidente no puede ser futura");
    }
    String identity = request.identidad();
    String phone = "compartir".equals(identity) ? request.telefono() : null;
    String email = "compartir".equals(identity) ? request.correo() : null;
    return new ReportRepository.Row(id, code, userId, request.tipo(),
      request.descripcion().trim(), LocalDateTime.of(date, time), request.distrito().trim(),
      request.direccion().trim(), identity, phone, email, "EN_REVISION",
      createdAt, null, request.latitud(), request.longitud());
  }

  public ReportDtos.Report get(UUID userId, String code) { return detail(owned(userId, code)); }

  @Transactional
  public ReportDtos.Report setStatus(String code, String status) {
    if (!Set.of("EN_REVISION", "ATENDIDO").contains(status)) throw bad("Estado inválido");
    var row = reports.byCode(code).orElseThrow(() -> new ApiException(
      HttpStatus.NOT_FOUND, "NOT_FOUND", "Reporte no encontrado"));
    reports.status(row.id(), status);
    return detail(reports.byCode(code).orElseThrow());
  }

  @Transactional
  public ReportDtos.Report update(UUID userId, String code, ReportDtos.Create request) {
    var previous = owned(userId, code);
    if (!"EN_REVISION".equals(previous.status())) {
      throw new ApiException(HttpStatus.CONFLICT, "REPORT_LOCKED", "El reporte ya fue atendido");
    }
    var candidate = candidate(previous.id(), code, userId, request, previous.createdAt());
    reports.update(candidate);
    return detail(candidate);
  }

  public ReportDtos.Page history(UUID userId, int page, int size) {
    if (page < 0 || size < 1 || size > 50) throw bad("Paginación inválida");
    var rows = reports.page(userId, size, page * size).stream().map(r ->
      new ReportDtos.Summary(r.code(), r.type(), r.occurredAt().toLocalDate(),
        r.district(), r.status(), r.createdAt())).toList();
    return new ReportDtos.Page(rows, page, size, reports.count(userId));
  }

  public List<ReportDtos.MapIncident> map(String district, String type) {
    if (district != null && district.length() > 100) throw bad("Distrito inválido");
    if (type != null && !TYPES.contains(type)) throw bad("Tipo inválido");
    return reports.map(district == null || district.isBlank() ? null : district, type, 100);
  }

  @Transactional
  public ReportDtos.Evidence upload(UUID userId, String code, MultipartFile file) {
    var report = owned(userId, code);
    if (!"EN_REVISION".equals(report.status())) throw locked();
    if (reports.evidenceCount(report.id()) >= 5) throw bad("Máximo 5 archivos");
    if (file.isEmpty() || file.getSize() > 20_000_000) throw bad("Archivo inválido");
    if (!MIME.contains(file.getContentType())) throw bad("Tipo de archivo no permitido");
    String filename = file.getOriginalFilename();
    if (filename == null) throw bad("Nombre de archivo inválido");
    filename = java.nio.file.Path.of(filename).getFileName().toString();
    if (filename.length() > 180) throw bad("Nombre de archivo demasiado largo");
    try {
      UUID id = UUID.randomUUID();
      byte[] bytes = file.getBytes();
      if (!matchesType(file.getContentType(), bytes)) throw bad("Contenido de archivo inválido");
      reports.addEvidence(id, report.id(), filename, file.getContentType(), bytes);
      return new ReportDtos.Evidence(id, filename, file.getContentType(), bytes.length);
    } catch (java.io.IOException error) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_FILE", "Archivo inválido");
    }
  }

  public byte[] download(UUID userId, String code, UUID evidenceId) {
    byte[] bytes = reports.evidenceBytes(evidenceId, owned(userId, code).id());
    if (bytes == null) {
      throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Archivo no encontrado");
    }
    return bytes;
  }

  @Transactional
  public void removeEvidence(UUID userId, String code, UUID evidenceId) {
    var report = owned(userId, code);
    if (!"EN_REVISION".equals(report.status())) throw locked();
    if (reports.removeEvidence(evidenceId, report.id()) == 0) {
      throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Archivo no encontrado");
    }
  }

  private boolean matchesType(String type, byte[] bytes) {
    if (type.equals("application/pdf")) return starts(bytes, 0x25, 0x50, 0x44, 0x46);
    if (type.equals("image/png")) return starts(bytes, 0x89, 0x50, 0x4E, 0x47);
    if (type.equals("image/jpeg")) return starts(bytes, 0xFF, 0xD8, 0xFF);
    return bytes.length > 12 && new String(bytes, 0, 4).equals("RIFF")
      && new String(bytes, 8, 4).equals("WEBP");
  }

  private boolean starts(byte[] bytes, int... signature) {
    if (bytes.length < signature.length) return false;
    for (int i = 0; i < signature.length; i++) {
      if ((bytes[i] & 0xff) != signature[i]) return false;
    }
    return true;
  }

  private ReportRepository.Row owned(UUID userId, String code) {
    return reports.owned(code, userId).orElseThrow(() -> new ApiException(
      HttpStatus.NOT_FOUND, "NOT_FOUND", "Reporte no encontrado"));
  }

  private ReportDtos.Report detail(ReportRepository.Row r) {
    return new ReportDtos.Report(r.code(), r.type(), r.description(),
      r.occurredAt().toLocalDate(), r.occurredAt().toLocalTime(), r.district(),
      r.address(), r.identityMode(), r.phone(), r.email(), r.status(),
      r.createdAt(), r.attendedAt(), reports.evidence(r.id()), r.latitude(), r.longitude());
  }

  private LocalDate parseDate(String value) {
    try { return LocalDate.parse(value,
      DateTimeFormatter.ofPattern("dd/MM/uuuu").withResolverStyle(ResolverStyle.STRICT)); }
    catch (DateTimeParseException e) { throw bad("Fecha inválida: use dd/MM/aaaa"); }
  }

  private LocalTime parseTime(String value) {
    try { return LocalTime.parse(value, DateTimeFormatter.ofPattern("HH:mm")); }
    catch (DateTimeParseException e) { throw bad("Hora inválida: use HH:mm"); }
  }

  private ApiException bad(String message) {
    return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_REPORT", message);
  }

  private ApiException locked() {
    return new ApiException(HttpStatus.CONFLICT, "REPORT_LOCKED", "El reporte ya fue atendido");
  }
}
