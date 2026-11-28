package com.alertaperu.backend.report;

import com.alertaperu.backend.security.CurrentUser;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api")
public class ReportController {
  private final ReportService reports;
  public ReportController(ReportService reports) { this.reports = reports; }

  @PostMapping("/reports")
  ResponseEntity<ReportDtos.Report> create(@Valid @RequestBody ReportDtos.Create body) {
    return ResponseEntity.status(HttpStatus.CREATED).body(reports.create(CurrentUser.id(), body));
  }

  @GetMapping("/reports")
  ReportDtos.Page history(@RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return reports.history(CurrentUser.id(), page, size);
  }

  @GetMapping("/reports/{code}")
  ReportDtos.Report detail(@PathVariable String code) {
    return reports.get(CurrentUser.id(), code);
  }

  @PutMapping("/reports/{code}")
  ReportDtos.Report update(@PathVariable String code,
      @Valid @RequestBody ReportDtos.Create body) {
    return reports.update(CurrentUser.id(), code, body);
  }

  @PostMapping(value = "/reports/{code}/evidence", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  ResponseEntity<ReportDtos.Evidence> upload(@PathVariable String code,
      @RequestPart MultipartFile file) {
    return ResponseEntity.status(HttpStatus.CREATED)
      .body(reports.upload(CurrentUser.id(), code, file));
  }

  @GetMapping("/reports/{code}/evidence/{id}")
  ResponseEntity<byte[]> download(@PathVariable String code, @PathVariable UUID id) {
    return ResponseEntity.ok().contentType(MediaType.APPLICATION_OCTET_STREAM)
      .body(reports.download(CurrentUser.id(), code, id));
  }

  @DeleteMapping("/reports/{code}/evidence/{id}")
  ResponseEntity<Void> remove(@PathVariable String code, @PathVariable UUID id) {
    reports.removeEvidence(CurrentUser.id(), code, id);
    return ResponseEntity.noContent().build();
  }

  @GetMapping("/incidents")
  List<ReportDtos.MapIncident> map(@RequestParam(required = false) String district,
      @RequestParam(required = false) String type) {
    return reports.map(district, type);
  }
}
