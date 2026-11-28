package com.alertaperu.backend.user;

import com.alertaperu.backend.api.ApiException;
import com.alertaperu.backend.auth.RefreshTokenRepository;
import com.alertaperu.backend.report.ReportRepository;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {
  private final UserRepository users;
  private final ReportRepository reports;
  private final PasswordEncoder encoder;
  private final RefreshTokenRepository refreshTokens;

  public UserService(UserRepository users, ReportRepository reports, PasswordEncoder encoder,
      RefreshTokenRepository refreshTokens) {
    this.users = users;
    this.reports = reports;
    this.encoder = encoder;
    this.refreshTokens = refreshTokens;
  }

  public UserDtos.Profile profile(UUID id) {
    var u = get(id);
    return new UserDtos.Profile(u.name(), "•••• " + u.dni().substring(4),
      u.district(), u.email(), u.phone(), u.anonymousDefault(), u.shareContactDefault());
  }

  public UserDtos.Accessibility accessibility(UUID id) {
    return users.accessibility(id);
  }

  @Transactional
  public UserDtos.Accessibility accessibility(UUID id, UserDtos.Accessibility body) {
    users.accessibility(id, body);
    return users.accessibility(id);
  }

  @Transactional
  public UserDtos.Profile update(UUID id, UserDtos.UpdateProfile body) {
    users.update(id, body.name().trim(), body.district(),
      body.email().trim().toLowerCase(java.util.Locale.ROOT), body.phone());
    return profile(id);
  }

  @Transactional
  public UserDtos.Profile preferences(UUID id, UserDtos.Preferences body) {
    users.preferences(id, body.anonymousDefault(), body.shareContactDefault());
    return profile(id);
  }

  @Transactional
  public void password(UUID id, UserDtos.ChangePassword body) {
    var u = get(id);
    if (!encoder.matches(body.currentPassword(), u.hash())) throw invalidCredentials();
    users.password(id, encoder.encode(body.newPassword()));
    refreshTokens.revokeAll(id);
  }

  @Transactional
  public UserDtos.DeletionStatus delete(UUID id, UserDtos.DeleteAccount body) {
    if (!body.confirmed()) throw new ApiException(HttpStatus.BAD_REQUEST,
      "CONFIRMATION_REQUIRED", "Confirma la eliminación");
    if (!encoder.matches(body.password(), get(id).hash())) throw invalidCredentials();
    users.scheduleDeletion(id);
    refreshTokens.revokeAll(id);
    var now = OffsetDateTime.now(ZoneOffset.UTC);
    return new UserDtos.DeletionStatus(now.toString(), now.plusDays(30).toString());
  }

  @Transactional
  public void cancelDeletion(String email, String password) {
    var u = users.byEmail(email.trim().toLowerCase(java.util.Locale.ROOT))
      .orElseThrow(this::invalidCredentials);
    if (!encoder.matches(password, u.hash()) || u.deletedAt() == null
        || u.deletedAt().plusDays(30).isBefore(OffsetDateTime.now(ZoneOffset.UTC))) {
      throw invalidCredentials();
    }
    users.cancelDeletion(u.id());
  }

  @Scheduled(cron = "0 0 3 * * *", zone = "UTC")
  @Transactional
  public void purgeDeleted() {
    var cutoff = OffsetDateTime.now(ZoneOffset.UTC).minusDays(30);
    reports.anonymizeForDeletedUsers(cutoff);
    users.purge(cutoff);
  }

  private UserRepository.User get(UUID id) {
    return users.byId(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,
      "NOT_FOUND", "Cuenta no encontrada"));
  }

  private ApiException invalidCredentials() {
    return new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
      "Credenciales inválidas");
  }
}
