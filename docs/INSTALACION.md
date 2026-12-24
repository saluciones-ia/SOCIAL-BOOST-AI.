# Instalación y despliegue

La app ya está armada en este proyecto. El esquema se aplica solo al arrancar: `migrations/0001_auth.sql` y `migrations/0002_social_boost.sql`.

Para un despliegue propio en Vercel, la rama es `grok-development`. `vercel.json` instala también las dependencias de desarrollo (`npm install --include=dev`) y compila con `npm run build`. Ese script ejecuta Vite y, si hay URL de base, aplica `migrations/*.sql`.

En Vercel, marca las variables como disponibles durante el build. Si no, las migraciones se saltan y producción arranca sin esquema.

Neon:

1. Proyecto Postgres. No pegues la URL en el repositorio.
2. `DATABASE_URL`: cadena con el host `-pooler`, para las funciones. Incluye `sslmode=require`.
3. `DATABASE_URL_UNPOOLED`: cadena directa, sin pooler. `npm run build` la usa para migrar. Si no existe, migra con `DATABASE_URL`.
4. El runtime sigue usando `DATABASE_URL`. No hace falta cambiar código al pasar de PGLite a Neon.

Variables de servidor, nunca en el código:

- Obligatorias para producción: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `BETTER_AUTH_SECRET` (32 bytes aleatorios) y `BETTER_AUTH_URL` (origen público `https`, sin ruta).
- `VITE_AUTH_ENABLED` no puede ser `false` si hay `DATABASE_URL`. Si lo es, la app se niega a usar un usuario de desarrollo sobre Neon.
- El inicio con Google y X pasa por el broker. Hacen falta `GROK_AUTH_ISSUER`, `GROK_AUTH_CLIENT_ID` y `GROK_AUTH_CLIENT_SECRET` de esta app. Sin ellas, el cliente de vista previa solo vale en `*.grok-sandbox.com`.
- `XAI_API_KEY` solo si se quiere el estudio de IA. Sin ella, la pantalla dice que no está disponible.
- Meta y TikTok, cuando existan: `META_APP_ID`, `META_APP_SECRET`, `META_REDIRECT_URI`, `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REDIRECT_URI`, `TOKEN_ENCRYPTION_KEY`. Tenerlas no completa el OAuth.

Cuando Meta y TikTok aprueben las apps, las variables de `SEGURIDAD.md` se cargan en el entorno del servidor. Después hay que implementar el callback OAuth y la columna cifrada de tokens en una migración nueva. Hasta ese commit, el producto debe seguir diciendo que la conexión no está lista.

Prueba manual mínima:

1. Entrar y confirmar que aparece un espacio.
2. Registrar una cuenta y ver “Pendiente de OAuth”.
3. Intentar conectar y comprobar que el aviso es de bloqueo, no de éxito.
4. Crear una pieza con fecha e intentar publicarla: queda bloqueada.
5. Crear un prospecto y ver el conteo del panel.
6. En administración, reclamar el rol solo la primera vez y editar un tope.
7. En la barra o en Ajustes, cambiar Oscuro, Claro y Automático, recargar y comprobar que se conserva.
