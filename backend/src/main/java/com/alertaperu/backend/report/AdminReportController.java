package com.alertaperu.backend.report;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/reports")
public class AdminReportController {
  public record StatusChange(@NotBlank @Pattern(regexp = "EN_REVISION|ATENDIDO") String status) {}
  private final ReportService reports;
  public AdminReportController(ReportService reports) { this.reports = reports; }

  @PatchMapping("/{code}/status")
  ReportDtos.Report change(@PathVariable String code,
      @Valid @RequestBody StatusChange body) {
    return reports.setStatus(code, body.status());
  }
}


