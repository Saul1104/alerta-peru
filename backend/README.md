# Backend de Alerta Perú

API REST en Spring Boot 4.1.1 y Java 25. Usa H2 persistente para desarrollo, JDBC con consultas
parametrizadas, Flyway, validación Bean Validation, JWT Bearer de 15 minutos y refresh tokens
rotativos de 30 días.

## Iniciar

```bash
cd backend
export JWT_SECRET="$(openssl rand -hex 32)"
export LOCAL_VERIFICATION_CODE=true
./mvnw spring-boot:run
```

El servidor escucha en `http://localhost:8080`. La base local se guarda en `backend/data/`.
`LOCAL_VERIFICATION_CODE=true` devuelve `localCode` en registro y recuperación **solo para desarrollo**.
Con el valor por defecto `false`, estas operaciones devuelven 503 porque todavía no hay servicio
de correo configurado. El modo local solo arranca si el servidor escucha en loopback; no
exponerlo mediante un proxy público.

Variables opcionales: `DB_URL` (JDBC; por defecto H2), `DB_USER`, `DB_PASSWORD`,
`SERVER_ADDRESS` (por defecto `127.0.0.1`),
`FRONTEND_ORIGIN` (por defecto `http://localhost:5173`). `JWT_SECRET` es obligatorio y debe
tener al menos 32 bytes. Configurar HTTPS en el proxy de producción.

## Base de datos en Supabase

El proyecto usa Supabase (PostgreSQL 17, proyecto `alerta-peru`) como base de datos. El backend se
conecta por JDBC mediante el *session pooler* (IPv4); el frontend no habla con Supabase directamente.

1. Copia `.env.example` como `.env` (está en `.gitignore`, nunca se sube) y completa
   `DB_PASSWORD` con la contraseña de la base y `JWT_SECRET` con `openssl rand -hex 32`.
2. `./mvnw spring-boot:run`: Spring lee `.env` y Flyway aplica las migraciones de
   `db/migration/postgresql/` (sin `.env` se usa H2 local con `db/migration/h2/`).
3. Solo la primera vez en una base nueva, ejecuta en el SQL Editor de Supabase:
   `ALTER TABLE public.flyway_schema_history ENABLE ROW LEVEL SECURITY;`
   (no va en una migración porque Flyway mantiene esa tabla bloqueada mientras migra).

Todas las tablas tienen RLS activado sin políticas: la API REST pública de Supabase (claves
`anon`/`authenticated`) no puede leerlas ni escribirlas, y el backend sí, porque se conecta como
propietario de las tablas. El aviso "RLS Enabled No Policy" del panel es esperado.

## API

Los endpoints protegidos usan `Authorization: Bearer <accessToken>`. Fechas de entrada:
`dd/MM/aaaa`; hora: `HH:mm`. Las respuestas de error contienen `code` y `message` sin trazas.

| Método | Ruta | Función |
| --- | --- | --- |
| POST | `/api/auth/register` | Registrar y generar código de verificación |
| POST | `/api/auth/verify` | Verificar código de seis dígitos |
| POST | `/api/auth/login` | Obtener JWT |
| POST | `/api/auth/refresh` | Renovar JWT con `refreshToken` y rotarlo |
| POST | `/api/auth/logout` | Revocar `refreshToken` |
| POST | `/api/auth/recovery` | Generar código de recuperación |
| POST | `/api/auth/reset-password` | Cambiar contraseña con código |
| POST | `/api/auth/cancel-deletion` | Cancelar eliminación con correo y contraseña |
| GET/PATCH | `/api/me` | Leer/actualizar datos personales |
| PATCH | `/api/me/preferences` | Preferencias de privacidad |
| GET/PATCH | `/api/me/accessibility` | Preferencias de accesibilidad |
| POST | `/api/me/password` | Cambiar contraseña autenticado |
| DELETE | `/api/me` | Solicitar eliminación; plazo de 30 días |
| POST/GET | `/api/reports` | Crear denuncia/listar historial paginado |
| GET/PUT | `/api/reports/{code}` | Consultar/corregir denuncia propia |
| POST | `/api/reports/{code}/evidence` | Adjuntar archivo multipart `file` |
| GET/DELETE | `/api/reports/{code}/evidence/{id}` | Descargar/quitar evidencia propia |
| GET | `/api/incidents?district=&type=` | Mapa público resumido, máximo 100 |
| PATCH | `/api/admin/reports/{code}/status` | Marcar `EN_REVISION` o `ATENDIDO` (rol ADMIN) |

Ejemplo de registro, verificación y denuncia:

```bash
curl -X POST http://localhost:8080/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ana Pérez","dni":"12345678","email":"ana@example.com","password":"ClaveSegura2026!","acceptPolicy":true}'

curl -X POST http://localhost:8080/api/auth/verify \
  -H 'Content-Type: application/json' \
  -d '{"email":"ana@example.com","code":"CODIGO_LOCAL"}'

curl -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ana@example.com","password":"ClaveSegura2026!"}'

curl -X POST http://localhost:8080/api/reports \
  -H 'Content-Type: application/json' -H 'Authorization: Bearer TOKEN' \
  -d '{"tipo":"Robo o asalto","descripcion":"Me robaron el teléfono en la calle","fecha":"10/10/2026","hora":"18:30","distrito":"Miraflores, Lima","direccion":"Av. Larco 450","identidad":"anonima","confirmado":true}'
```

Tipos de incidente: `Robo o asalto`, `Accidente de tránsito`, `Incendio`,
`Emergencia médica`, `Violencia o agresión`, `Peligro en la vía pública`, `Otro`.
La evidencia admite hasta cinco archivos JPG, PNG, WebP o PDF de máximo 20 MB. El mapa omite
descripción, dirección exacta, contactos y evidencia. Al cumplirse el plazo de eliminación,
los reportes se conservan sin datos personales ni adjuntos.

Para asignar un operador, cambiar `users.role` a `ADMIN` directamente en la base de datos tras
crear y verificar su cuenta. No existe un endpoint público para conceder este rol.
Las migraciones se ejecutan automáticamente. Los scripts de `db/rollback/` son manuales y deben
aplicarse en orden descendente después de restaurar una copia de la base; el script 1 elimina datos.

## Estado de integración

El frontend todavía usa valores ficticios y no consume esta API. No hay integración con RENIEC,
correo real, GPS, mapa geográfico ni entidades de emergencia. La validación de DNI comprueba
solo el formato de ocho dígitos; no confirma la identidad.

```bash
./mvnw test
```
