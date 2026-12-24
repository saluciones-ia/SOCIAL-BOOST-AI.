# Seguridad

- El acceso de la plataforma no guarda contraseñas de Instagram o TikTok.
- Los secretos de Meta, TikTok, cifrado e IA se leen solo en el servidor. No van al navegador ni al repositorio.
- No hay archivo `.env` en el repo. Las variables las inyecta el entorno cuando existan.
- Toda lectura y escritura de negocio exige sesión y membresía del espacio.
- Un admin de un cliente no lee filas de otro: la consulta lleva `workspace_id` comprobado.
- La bitácora guarda la acción, no tokens.
- OAuth no marca éxito. No hay columna donde esconder un token en claro.
- El primer admin de plataforma solo puede reclamarse si la tabla está vacía.
- Invitar no eleva a nadie hasta que esa persona inicia sesión con el correo invitado.

## Variables que faltan para las redes

`META_APP_ID`, `META_APP_SECRET`, `META_REDIRECT_URI`, `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REDIRECT_URI`, `TOKEN_ENCRYPTION_KEY`.

Aunque estén presentes, esta versión sigue sin completar el código de OAuth. Ver `INTEGRACIONES.md`.
