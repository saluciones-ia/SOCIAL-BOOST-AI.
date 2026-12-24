# Plan de desarrollo

## Hecho en esta base

1. Arquitectura y modelo multiempresa.
2. Proyecto ejecutable con acceso real y base real.
3. Panel, cuentas, calendario, comentarios, mensajes, estudio, análisis, prospectos, equipo, planes, avisos, actividad y administración.
4. Límites de plan aplicados al crear.
5. IA de contenido, respuestas y recomendación, solo cuando el usuario lo pide.
6. Integraciones oficiales preparadas como estado bloqueado, no como conexión falsa.
7. Identidad visual con modo oscuro, modo claro y automático. Ajustes explica qué sigue sin existir.

## Siguiente, cuando existan credenciales y aprobación

1. App de Meta con Instagram Content Publishing, comentarios y, si aplica, mensajes. Redirect y webhook firmado.
2. App de TikTok con Login Kit y Content Posting API.
3. Cifrado de tokens en servidor (`TOKEN_ENCRYPTION_KEY`) y una migración nueva. Hasta entonces no se agrega columna de token.
4. Publicar solo tras un `external_post_id` real. Si la API falla, la pieza sigue bloqueada.
5. Sincronizar comentarios e insights oficiales en tablas separadas de las capturas manuales.
6. Pasarela de pago. Hasta entonces una solicitud no cambia el plan.

## No entra en el producto

Seguidores falsos, likes masivos, follow/unfollow, scraping privado ni automatizaciones que evadan las plataformas.
