package com.alertaperu.backend;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

@SpringBootTest
@TestPropertySource(properties = {
  "spring.datasource.url=jdbc:h2:mem:context_test;DB_CLOSE_DELAY=-1",
  "app.jwt-secret=abcdefghijklmnopqrstuvwxyz0123456789"
})
class BackendApplicationTests {

  @Test
  void contextLoads() {}

}
