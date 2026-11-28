package com.alertaperu.backend.auth;

import com.alertaperu.backend.api.ApiException;
import com.alertaperu.backend.security.JwtService;
import com.alertaperu.backend.user.UserRepository;
import java.security.SecureRandom;
import java.util.Base64;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
  private final UserRepository users;
  private final JdbcTemplate jdbc;
  private final PasswordEncoder encoder;
  private final JwtService jwt;
  private final RefreshTokenRepository refreshTokens;
  private final boolean localCodes;
  private final SecureRandom random = new SecureRandom();

  public AuthService(UserRepository users, JdbcTemplate jdbc, PasswordEncoder encoder,
      JwtService jwt, RefreshTokenRepository refreshTokens,
      @Value("${app.local-verification-code}") boolean localCodes,
      @Value("${server.address}") String bindAddress,
      @Value("${app.demo-public-codes:false}") boolean demoPublicCodes) {
    if (localCodes && !demoPublicCodes
        && !java.util.Set.of("127.0.0.1", "localhost", "::1").contains(bindAddress)) {
      throw new IllegalStateException("LOCAL_VERIFICATION_CODE requiere servidor local");
    }
    this.users = users;
    this.jdbc = jdbc;
    this.encoder = encoder;
    this.jwt = jwt;
    this.refreshTokens = refreshTokens;
    this.localCodes = localCodes;
  }

  private String email(String value) { return value.trim().toLowerCase(java.util.Locale.ROOT); }

  @Transactional
  public AuthDtos.CodeSent register(AuthDtos.Register request) {
    requireLocalCodes();
    String email = email(request.email());
    if (users.byEmail(email).isPresent()) {
      throw new ApiException(HttpStatus.CONFLICT, "ACCOUNT_EXISTS", "La cuenta ya existe");
    }
    UUID id = UUID.randomUUID();
    users.create(id, request.name().trim(), request.dni(), email,
      encoder.encode(request.password()));
    return code(id, "VERIFY", 10);
  }

  @Transactional
  public void verify(AuthDtos.Verify request) {
    var user = users.byEmail(email(request.email())).orElseThrow(this::invalidCode);
    consume(user.id(), "VERIFY", request.code());
    users.verify(user.id());
  }

  @Transactional
  public AuthDtos.Token login(AuthDtos.Login request) {
    var user = users.byEmail(email(request.email()))
      .orElseThrow(this::invalidCredentials);
    if (!encoder.matches(request.password(), user.hash()) || !user.verified()
        || user.deletedAt() != null) throw invalidCredentials();
    return issueTokens(user.id());
  }

  @Transactional
  public AuthDtos.Token refresh(AuthDtos.Refresh request) {
    var token = findRefresh(request.refreshToken());
    if (!users.isActive(token.userId())) throw invalidCredentials();
    refreshTokens.revoke(token.id());
    return issueTokens(token.userId());
  }

  @Transactional
  public void logout(AuthDtos.Refresh request) {
    var token = findRefresh(request.refreshToken());
    refreshTokens.revoke(token.id());
  }

  @Transactional
  public AuthDtos.CodeSent recovery(AuthDtos.EmailRequest request) {
    requireLocalCodes();
    var user = users.byEmail(email(request.email()));
    if (user.isEmpty() || !user.get().verified() || user.get().deletedAt() != null) {
      return new AuthDtos.CodeSent("Si existe la cuenta, se envió un código", null);
    }
    return code(user.get().id(), "RESET", 30);
  }

  @Transactional
  public void reset(AuthDtos.ResetPassword request) {
    var user = users.byEmail(email(request.email())).orElseThrow(this::invalidCode);
    consume(user.id(), "RESET", request.code());
    users.password(user.id(), encoder.encode(request.newPassword()));
    refreshTokens.revokeAll(user.id());
  }

  private AuthDtos.Token issueTokens(UUID userId) {
    UUID id = UUID.randomUUID();
    byte[] bytes = new byte[32];
    random.nextBytes(bytes);
    String secret = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    refreshTokens.create(id, userId, encoder.encode(secret),
      OffsetDateTime.now(ZoneOffset.UTC).plusDays(30));
    return new AuthDtos.Token(jwt.issue(userId), id + "." + secret, "Bearer", 900);
  }

  private RefreshTokenRepository.Token findRefresh(String value) {
    String[] parts = value.split("\\.", 2);
    try {
      var token = refreshTokens.byId(UUID.fromString(parts[0]))
        .orElseThrow(this::invalidCredentials);
      if (parts.length != 2 || token.revokedAt() != null
          || token.expiresAt().isBefore(OffsetDateTime.now(ZoneOffset.UTC))
          || !encoder.matches(parts[1], token.hash())) throw invalidCredentials();
      return token;
    } catch (IllegalArgumentException error) {
      throw invalidCredentials();
    }
  }

  private AuthDtos.CodeSent code(UUID userId, String purpose, int minutes) {
    String code = String.format("%06d", random.nextInt(1_000_000));
    jdbc.update("DELETE FROM auth_codes WHERE user_id=? AND purpose=?", userId, purpose);
    jdbc.update("INSERT INTO auth_codes(id,user_id,code_hash,purpose,expires_at) VALUES(?,?,?,?,?)",
      UUID.randomUUID(), userId, encoder.encode(code), purpose,
      OffsetDateTime.now(ZoneOffset.UTC).plusMinutes(minutes));
    return new AuthDtos.CodeSent("Código generado", localCodes ? code : null);
  }

  private void consume(UUID userId, String purpose, String code) {
    var rows = jdbc.query("SELECT id,code_hash FROM auth_codes WHERE user_id=? "
      + "AND purpose=? AND consumed_at IS NULL AND expires_at>CURRENT_TIMESTAMP",
      (rs, i) -> new String[] {rs.getString("id"), rs.getString("code_hash")},
      userId, purpose);
    if (rows.isEmpty() || !encoder.matches(code, rows.getFirst()[1])) throw invalidCode();
    jdbc.update("UPDATE auth_codes SET consumed_at=CURRENT_TIMESTAMP WHERE id=?",
      UUID.fromString(rows.getFirst()[0]));
  }

  private void requireLocalCodes() {
    if (!localCodes) throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
      "DELIVERY_NOT_CONFIGURED", "El envío de códigos aún no está configurado");
  }

  private ApiException invalidCode() {
    return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CODE", "Código inválido o vencido");
  }

  private ApiException invalidCredentials() {
    return new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
      "Credenciales inválidas");
  }
}
