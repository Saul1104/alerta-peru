-- Supabase expone el esquema public a través de su API REST (roles anon/authenticated).
-- El backend accede directamente por JDBC como propietario de las tablas, por lo que
-- habilitar RLS sin políticas bloquea el acceso externo sin afectar a la API Spring Boot.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens ENABLE ROW LEVEL SECURITY;
-- flyway_schema_history no se modifica aquí: Flyway la mantiene bloqueada durante la migración.
-- Su RLS se activa una sola vez desde el SQL Editor de Supabase (ver backend/README.md).
