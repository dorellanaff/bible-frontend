# Configuración de inicio de sesión

La aplicación usa Firebase Authentication para Google y el backend verifica los
ID tokens antes de leer o sincronizar versículos resaltados.

## Firebase

1. Crea un proyecto en Firebase y agrega una aplicación web.
2. En **Authentication → Sign-in method**, habilita Google.
3. En **Authentication → Settings → Authorized domains**, agrega los dominios
   de desarrollo y producción de Lamp.
4. Copia la configuración de la aplicación web a `.env.local` usando
   `.env.example` como plantilla.

La configuración web de Firebase se publica en el cliente y no contiene la
clave privada de la cuenta de servicio.

## Backend en Render

Configura estas variables en el servicio:

- `FIREBASE_PROJECT_ID`: ID del proyecto Firebase.
- `FIREBASE_SERVICE_ACCOUNT_JSON`: JSON completo de una cuenta de servicio con
  permiso para verificar tokens de Firebase Authentication. Guárdalo como
  variable secreta en Render; no lo agregues al repositorio ni al frontend.
- `FRONTEND_ORIGINS`: dominios de Lamp separados por comas, por ejemplo el
  dominio de producción y `http://localhost:9002` para desarrollo.

El backend crea `user_highlights` en Neon al iniciar. Los endpoints autenticados
son `GET /api/me/highlights` y `POST /api/me/highlights/sync`.

Apple queda pendiente de una cuenta Apple Developer para registrar y habilitar
ese proveedor en Firebase.
