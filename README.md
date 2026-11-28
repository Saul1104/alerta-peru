# Alerta Perú

- [Frontend React/Vite](Frontend%20AP/)
- [Backend Spring Boot](backend/README.md)

El frontend consume la API del backend a través de `Frontend AP/src/api.ts`. En desarrollo Vite
redirige `/api` a `http://localhost:8080` (ver `vite.config.ts`), por lo que no hay problemas de CORS.

## Ejecutar todo

```bash
# Terminal 1: backend (Java 25)
cd backend
export JWT_SECRET="$(openssl rand -hex 32)"
export LOCAL_VERIFICATION_CODE=true   # solo desarrollo: no hay servicio de correo
./mvnw spring-boot:run

# Terminal 2: frontend
cd "Frontend AP"
npm install
npm run dev                           # http://localhost:5173
```

Con `LOCAL_VERIFICATION_CODE=true` el código de verificación y el de recuperación llegan en la
respuesta de la API y la interfaz los rellena sola, porque no hay correo real configurado.
