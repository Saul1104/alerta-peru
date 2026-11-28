package com.alertaperu.backend.api;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@RestControllerAdvice
public class GlobalErrorHandler {
  private static final Logger log = LoggerFactory.getLogger(GlobalErrorHandler.class);

  @ExceptionHandler(ApiException.class)
  ResponseEntity<ApiError> api(ApiException error) {
    return ResponseEntity.status(error.status())
      .body(ApiError.of(error.code(), error.getMessage()));
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  ResponseEntity<Map<String, Object>> validation(MethodArgumentNotValidException error) {
    var fields = error.getBindingResult().getFieldErrors().stream()
      .collect(java.util.stream.Collectors.toMap(e -> e.getField(),
        e -> e.getDefaultMessage() == null ? "Valor inválido" : e.getDefaultMessage(),
        (first, ignored) -> first));
    return ResponseEntity.badRequest().body(Map.of("code", "VALIDATION_ERROR", "fields", fields));
  }

  @ExceptionHandler(MaxUploadSizeExceededException.class)
  ResponseEntity<ApiError> upload() {
    return ResponseEntity.badRequest()
      .body(ApiError.of("FILE_TOO_LARGE", "Máximo 20 MB por archivo"));
  }

  @ExceptionHandler(DataIntegrityViolationException.class)
  ResponseEntity<ApiError> conflict() {
    return ResponseEntity.status(HttpStatus.CONFLICT)
      .body(ApiError.of("CONFLICT", "El recurso ya existe"));
  }

  @ExceptionHandler({HttpMessageNotReadableException.class,
      MissingServletRequestPartException.class, MethodArgumentTypeMismatchException.class})
  ResponseEntity<ApiError> malformed() {
    return ResponseEntity.badRequest()
      .body(ApiError.of("BAD_REQUEST", "Solicitud inválida"));
  }

  @ExceptionHandler(NoResourceFoundException.class)
  ResponseEntity<ApiError> missing() {
    return ResponseEntity.status(HttpStatus.NOT_FOUND)
      .body(ApiError.of("NOT_FOUND", "Recurso no encontrado"));
  }

  @ExceptionHandler(Exception.class)
  ResponseEntity<ApiError> unexpected(Exception error, HttpServletRequest request) {
    log.error("Error interno en {}", request.getRequestURI(), error);
    return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
      .body(ApiError.of("INTERNAL_ERROR", "Ocurrió un error interno"));
  }
}
