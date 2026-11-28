package com.alertaperu.backend.auth;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class RefreshTokenRepository {
  public record Token(UUID id, UUID userId, String hash, OffsetDateTime expiresAt,
      OffsetDateTime revokedAt) {}
  private final JdbcTemplate jdbc;
  public RefreshTokenRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

  public void create(UUID id, UUID userId, String hash, OffsetDateTime expiresAt) {
    jdbc.update("INSERT INTO refresh_tokens(id,user_id,token_hash,expires_at) VALUES(?,?,?,?)",
      id, userId, hash, expiresAt);
  }

  public Optional<Token> byId(UUID id) {
    return jdbc.query("SELECT * FROM refresh_tokens WHERE id=?", (rs, i) ->
      new Token(rs.getObject("id", UUID.class), rs.getObject("user_id", UUID.class),
        rs.getString("token_hash"), rs.getObject("expires_at", OffsetDateTime.class),
        rs.getObject("revoked_at", OffsetDateTime.class)), id).stream().findFirst();
  }

  public void revoke(UUID id) {
    jdbc.update("UPDATE refresh_tokens SET revoked_at=CURRENT_TIMESTAMP WHERE id=?", id);
  }

  public void revokeAll(UUID userId) {
    jdbc.update("UPDATE refresh_tokens SET revoked_at=CURRENT_TIMESTAMP "
      + "WHERE user_id=? AND revoked_at IS NULL", userId);
  }
}
