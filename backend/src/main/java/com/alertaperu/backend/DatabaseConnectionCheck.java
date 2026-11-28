package com.alertaperu.backend;

import java.sql.Connection;
import java.sql.DatabaseMetaData;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class DatabaseConnectionCheck implements ApplicationRunner {
  private static final Logger log = LoggerFactory.getLogger(DatabaseConnectionCheck.class);

  private final DataSource dataSource;

  public DatabaseConnectionCheck(DataSource dataSource) {
    this.dataSource = dataSource;
  }

  @Override
  public void run(ApplicationArguments args) throws Exception {
    try (Connection connection = dataSource.getConnection()) {
      DatabaseMetaData meta = connection.getMetaData();
      log.info("Conexion a base de datos exitosa: {} {} (usuario: {})",
          meta.getDatabaseProductName(), meta.getDatabaseProductVersion(), meta.getUserName());
    }
  }
}
