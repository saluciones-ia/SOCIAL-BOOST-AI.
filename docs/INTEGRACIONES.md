# Integraciones oficiales

Estado actual: **no configuradas y no simuladas**.

`attemptConnect` y `attemptPublish` consultan si existen las variables de servidor. Responden error, escriben la bitácora y, en una pieza, dejan el estado `blocked`. No crean un id externo ni cambian la cuenta a conectada.

## Meta / Instagram

Hace falta una app de Meta con una cuenta de Instagram profesional vinculada a una página. Permisos a revisar y someter:

- Instagram Business login / contenido
- `instagram_content_publish`
- comentarios, si se va a responder de verdad
- mensajes, solo con acceso avanzado y ventana de conversación

Webhook: verificar firma `X-Hub-Signature-256` antes de tocar datos. Guardar el token de página o de usuario cifrado, con caducidad, en una migración posterior.

## TikTok

Hace falta una app aprobada con Login Kit y Content Posting API. El contenido de video tiene revisión propia. No hay scraping del perfil para “rellenar” estadísticas.

## IA

Las generaciones salen de la API de xAI en el servidor, modelo `grok-4.5`, con tope de salida y el cupo mensual del plan. Si la clave no está, la pantalla dice que la IA no está disponible. No hay texto de relleno.

## Cobros

No hay Stripe ni Mercado Pago. Una solicitud de plan es una fila `subscriptions.status = solicitud`.
