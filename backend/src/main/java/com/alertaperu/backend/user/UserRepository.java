package com.alertaperu.backend.user;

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
public class UserRepository {
  public record User(UUID id, String name, String dni, String email, String hash,
      String district, String phone, boolean verified, boolean anonymousDefault,
      boolean shareContactDefault, OffsetDateTime deletedAt, String role) {}

  private static final RowMapper<User> MAPPER = (rs, row) -> map(rs);
  private final JdbcTemplate jdbc;

  public UserRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

  private static User map(ResultSet rs) throws SQLException {
    return new User(rs.getObject("id", UUID.class), rs.getString("name"), rs.getString("dni"),
      rs.getString("email"), rs.getString("password_hash"), rs.getString("district"),
      rs.getString("phone"), rs.getBoolean("verified"), rs.getBoolean("anonymous_default"),
      rs.getBoolean("share_contact_default"),
      rs.getObject("deleted_at", OffsetDateTime.class), rs.getString("role"));
  }

  public Optional<User> byEmail(String email) {
    List<User> rows = jdbc.query("SELECT * FROM users WHERE email = ?", MAPPER, email);
    return rows.stream().findFirst();
  }

  public Optional<User> byId(UUID id) {
    List<User> rows = jdbc.query("SELECT * FROM users WHERE id = ?", MAPPER, id);
    return rows.stream().findFirst();
  }

  public boolean isActive(UUID id) {
    return byId(id).map(u -> u.verified() && u.deletedAt() == null).orElse(false);
  }

  public void create(UUID id, String name, String dni, String email, String hash) {
    jdbc.update("INSERT INTO users(id,name,dni,email,password_hash,created_at) "
      + "VALUES(?,?,?,?,?,CURRENT_TIMESTAMP)", id, name, dni, email, hash);
  }

  public void verify(UUID id) {
    jdbc.update("UPDATE users SET verified = TRUE WHERE id = ?", id);
  }

  public void update(UUID id, String name, String district, String email, String phone) {
    jdbc.update("UPDATE users SET name=?, district=?, email=?, phone=? WHERE id=?",
      name, district, email, phone, id);
  }

  public void preferences(UUID id, boolean anonymous, boolean shareContact) {
    jdbc.update("UPDATE users SET anonymous_default=?, share_contact_default=? WHERE id=?",
      anonymous, shareContact, id);
  }

  public UserDtos.Accessibility accessibility(UUID id) {
    return jdbc.queryForObject("SELECT dark_mode,daltonismo,font_size,high_contrast,"
      + "reduced_transparency,screen_reader FROM users WHERE id=?", (rs, i) ->
      new UserDtos.Accessibility(rs.getBoolean("dark_mode"), rs.getString("daltonismo"),
        rs.getString("font_size"), rs.getBoolean("high_contrast"),
        rs.getBoolean("reduced_transparency"), rs.getBoolean("screen_reader")), id);
  }

  public void accessibility(UUID id, UserDtos.Accessibility body) {
    jdbc.update("UPDATE users SET dark_mode=?,daltonismo=?,font_size=?,high_contrast=?,"
      + "reduced_transparency=?,screen_reader=? WHERE id=?", body.darkMode(),
      body.daltonismo(), body.fontSize(), body.highContrast(),
      body.reducedTransparency(), body.screenReader(), id);
  }

  public void password(UUID id, String hash) {
    jdbc.update("UPDATE users SET password_hash=? WHERE id=?", hash, id);
  }

  public void scheduleDeletion(UUID id) {
    jdbc.update("UPDATE users SET deleted_at=CURRENT_TIMESTAMP WHERE id=?", id);
  }

  public void cancelDeletion(UUID id) {
    jdbc.update("UPDATE users SET deleted_at=NULL WHERE id=?", id);
  }

  public void purge(OffsetDateTime cutoff) {
    jdbc.update("DELETE FROM users WHERE deleted_at < ?", cutoff);
  }
}
