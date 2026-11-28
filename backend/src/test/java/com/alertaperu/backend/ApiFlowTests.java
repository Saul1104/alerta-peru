package com.alertaperu.backend;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.mock.web.MockMultipartFile;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
  "spring.datasource.url=jdbc:h2:mem:api_flow;DB_CLOSE_DELAY=-1",
  "app.jwt-secret=abcdefghijklmnopqrstuvwxyz0123456789",
  "app.local-verification-code=true"
})
class ApiFlowTests {
  @Autowired MockMvc mvc;
  private final ObjectMapper json = new ObjectMapper();

  @Test
  void registerVerifyLoginReportAndDelete() throws Exception {
    String email = "test-" + UUID.randomUUID() + "@example.com";
    String dni = String.format("%08d", Math.abs(UUID.randomUUID().hashCode()) % 100_000_000);
    String register = """
      {"name":"Ana Pérez","dni":"%s","email":"%s", 
       "password":"Clave2026!","acceptPolicy":true}
      """.formatted(dni, email);
    String result = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
      .content(register)).andExpect(status().isCreated()).andReturn().getResponse()
      .getContentAsString();
    String code = json.readTree(result).get("localCode").asText();
    mvc.perform(post("/api/auth/verify").contentType(MediaType.APPLICATION_JSON)
      .content("{\"email\":\"" + email + "\",\"code\":\"" + code + "\"}"))
      .andExpect(status().isOk());
    result = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
      .content("{\"email\":\"" + email + "\",\"password\":\"Clave2026!\"}"))
      .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    String token = json.readTree(result).get("accessToken").asText();
    String refresh = json.readTree(result).get("refreshToken").asText();
    result = mvc.perform(post("/api/auth/refresh").contentType(MediaType.APPLICATION_JSON)
      .content("{\"refreshToken\":\"" + refresh + "\"}"))
      .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    mvc.perform(post("/api/auth/refresh").contentType(MediaType.APPLICATION_JSON)
      .content("{\"refreshToken\":\"" + refresh + "\"}"))
      .andExpect(status().isUnauthorized());
    token = json.readTree(result).get("accessToken").asText();
    refresh = json.readTree(result).get("refreshToken").asText();

    mvc.perform(get("/api/me").header("Authorization", "Bearer " + token))
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.maskedDni").value("•••• " + dni.substring(4)));
    String report = """
      {"tipo":"Robo o asalto","descripcion":"Me robaron el teléfono en la calle",
       "fecha":"10/10/2026","hora":"18:30","distrito":"Miraflores, Lima",
       "direccion":"Av. Larco 450","identidad":"anonima","confirmado":true}
      """;
    result = mvc.perform(post("/api/reports").header("Authorization", "Bearer " + token)
      .contentType(MediaType.APPLICATION_JSON).content(report))
      .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
    String reportCode = json.readTree(result).get("code").asText();
    var file = new MockMultipartFile("file", "evidencia.pdf", "application/pdf",
      "%PDF-1.7\ncontenido".getBytes(java.nio.charset.StandardCharsets.UTF_8));
    result = mvc.perform(multipart("/api/reports/" + reportCode + "/evidence")
      .file(file).header("Authorization", "Bearer " + token))
      .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
    String evidenceId = json.readTree(result).get("id").asText();
    mvc.perform(get("/api/reports/" + reportCode + "/evidence/" + evidenceId)
      .header("Authorization", "Bearer " + token)).andExpect(status().isOk());
    mvc.perform(get("/api/reports").header("Authorization", "Bearer " + token))
      .andExpect(status().isOk()).andExpect(jsonPath("$.items", hasSize(1)));
    mvc.perform(get("/api/incidents"))
      .andExpect(status().isOk()).andExpect(jsonPath("$[0].code").value(reportCode))
      .andExpect(jsonPath("$[0].address").doesNotExist())
      .andExpect(jsonPath("$[0].description").doesNotExist());
    mvc.perform(get("/api/admin/reports/" + reportCode).header("Authorization", "Bearer " + token))
      .andExpect(status().isForbidden());
    mvc.perform(get("/api/reports/" + reportCode)).andExpect(status().isUnauthorized());
    mvc.perform(delete("/api/me").header("Authorization", "Bearer " + token)
      .contentType(MediaType.APPLICATION_JSON)
      .content("{\"password\":\"Clave2026!\",\"confirmed\":true}"))
      .andExpect(status().isOk());
    mvc.perform(get("/api/me").header("Authorization", "Bearer " + token))
      .andExpect(status().isUnauthorized());
    mvc.perform(post("/api/auth/refresh").contentType(MediaType.APPLICATION_JSON)
      .content("{\"refreshToken\":\"" + refresh + "\"}"))
      .andExpect(status().isUnauthorized());
  }

  @Test
  void invalidPayloadsAreRejected() throws Exception {
    mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
      .content("{\"name\":\"A\",\"dni\":\"123\",\"email\":\"bad\"," 
        + "\"password\":\"short\",\"acceptPolicy\":false}"))
      .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    mvc.perform(get("/api/reports")).andExpect(status().isUnauthorized());
  }
}
