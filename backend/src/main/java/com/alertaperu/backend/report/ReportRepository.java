package com.alertaperu.backend.report;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class ReportRepository {
  public record Row(UUID id, String code, UUID userId, String type, String description,
      java.time.LocalDateTime occurredAt, String district, String address,
      String identityMode, String phone, String email, String status,
      OffsetDateTime createdAt, OffsetDateTime attendedAt, Double latitude, Double longitude) {}

  private static final RowMapper<Row> MAPPER = (rs, i) -> map(rs);
  private final JdbcTemplate jdbc;
  public ReportRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

  private static Row map(ResultSet rs) throws SQLException {
    return new Row(rs.getObject("id", UUID.class), rs.getString("code"),
      rs.getObject("user_id", UUID.class), rs.getString("type"),
      rs.getString("description"), rs.getObject("occurred_at", java.time.LocalDateTime.class),
      rs.getString("district"), rs.getString("address"), rs.getString("identity_mode"),
      rs.getString("contact_phone"), rs.getString("contact_email"), rs.getString("status"),
      rs.getObject("created_at", OffsetDateTime.class),
      rs.getObject("attended_at", OffsetDateTime.class),
      rs.getObject("latitude", Double.class), rs.getObject("longitude", Double.class));
  }

  public void create(Row row) {
    jdbc.update("INSERT INTO reports(id,code,user_id,type,description,occurred_at,district,"
      + "address,identity_mode,contact_phone,contact_email,status,created_at,latitude,longitude) "
      + "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", row.id(), row.code(), row.userId(),
      row.type(), row.description(), row.occurredAt(), row.district(), row.address(),
      row.identityMode(), row.phone(), row.email(), row.status(), row.createdAt(),
      row.latitude(), row.longitude());
  }

  public Optional<Row> owned(String code, UUID userId) {
    return jdbc.query("SELECT * FROM reports WHERE code=? AND user_id=?", MAPPER,
      code, userId).stream().findFirst();
  }

  public Optional<Row> byCode(String code) {
    return jdbc.query("SELECT * FROM reports WHERE code=?", MAPPER, code).stream().findFirst();
  }

  public void status(UUID id, String value) {
    jdbc.update("UPDATE reports SET status=?, attended_at=? WHERE id=?", value,
      "ATENDIDO".equals(value) ? OffsetDateTime.now(java.time.ZoneOffset.UTC) : null, id);
  }

  public void update(Row row) {
    jdbc.update("UPDATE reports SET type=?,description=?,occurred_at=?,district=?,address=?,"
      + "identity_mode=?,contact_phone=?,contact_email=?,latitude=?,longitude=? WHERE id=?",
      row.type(), row.description(), row.occurredAt(), row.district(), row.address(),
      row.identityMode(), row.phone(), row.email(), row.latitude(), row.longitude(), row.id());
  }

  public List<Row> page(UUID userId, int size, int offset) {
    return jdbc.query("SELECT * FROM reports WHERE user_id=? ORDER BY created_at DESC "
      + "LIMIT ? OFFSET ?", MAPPER, userId, size, offset);
  }

  public long count(UUID userId) {
    return jdbc.queryForObject("SELECT COUNT(*) FROM reports WHERE user_id=?",
      Long.class, userId);
  }

  public List<ReportDtos.MapIncident> map(String district, String type, int limit) {
    String sql = "SELECT code,type,district,CAST(occurred_at AS DATE) AS incident_day,status,"
      + "latitude,longitude FROM reports WHERE (CAST(? AS VARCHAR) IS NULL OR LOWER(district) LIKE LOWER(?)) "
      + "AND (CAST(? AS VARCHAR) IS NULL OR type=?) ORDER BY created_at DESC LIMIT ?";
    String pattern = district == null ? null : "%" + district + "%";
    return jdbc.query(sql, (rs, i) -> new ReportDtos.MapIncident(rs.getString("code"),
      rs.getString("type"), rs.getString("district"),
      rs.getDate("incident_day").toLocalDate(), rs.getString("status"),
      round(rs.getObject("latitude", Double.class)), round(rs.getObject("longitude", Double.class))),
      district, pattern, type, type, limit);
  }

  private static Double round(Double v) {
    return v == null ? null : Math.round(v * 1000d) / 1000d;
  }

  public int evidenceCount(UUID id) {
    return jdbc.queryForObject("SELECT COUNT(*) FROM evidence WHERE report_id=?",
      Integer.class, id);
  }

  public List<ReportDtos.Evidence> evidence(UUID id) {
    return jdbc.query("SELECT id,filename,content_type,size_bytes FROM evidence WHERE report_id=?",
      (rs, i) -> new ReportDtos.Evidence(rs.getObject("id", UUID.class),
        rs.getString("filename"), rs.getString("content_type"), rs.getLong("size_bytes")), id);
  }

  public void addEvidence(UUID id, UUID reportId, String filename,
      String contentType, byte[] bytes) {
    jdbc.update("INSERT INTO evidence(id,report_id,filename,content_type,size_bytes,content,"
      + "created_at) VALUES(?,?,?,?,?,?,CURRENT_TIMESTAMP)", id, reportId,
      filename, contentType, bytes.length, bytes);
  }

  public byte[] evidenceBytes(UUID id, UUID reportId) {
    return jdbc.query("SELECT content FROM evidence WHERE id=? AND report_id=?",
      (rs, i) -> rs.getBytes("content"), id, reportId).stream().findFirst()
      .orElse(null);
  }

  public int removeEvidence(UUID id, UUID reportId) {
    return jdbc.update("DELETE FROM evidence WHERE id=? AND report_id=?", id, reportId);
  }

  public void anonymizeForDeletedUsers(OffsetDateTime cutoff) {
    jdbc.update("DELETE FROM evidence WHERE report_id IN "
      + "(SELECT r.id FROM reports r JOIN users u ON r.user_id=u.id WHERE u.deleted_at < ?)",
      cutoff);
    jdbc.update("UPDATE reports SET contact_phone=NULL,contact_email=NULL,user_id=NULL,"
      + "description='Contenido retirado por privacidad',address=district,"
      + "latitude=ROUND(latitude,3),longitude=ROUND(longitude,3) "
      + "WHERE user_id IN (SELECT id FROM users WHERE deleted_at < ?)", cutoff);
  }
}
