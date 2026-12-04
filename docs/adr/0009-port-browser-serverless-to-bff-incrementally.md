# Portar al BFF los serverless que llama el navegador, uno a uno; los de backend se quedan

Los endpoints de Twilio Functions que hoy llama el navegador se portan al BFF: `serverlesscallcentrever2`, la parte de configuración de `global-services`, `auth0`, `transfer-passive-task-service` y los endpoints `access` de estadísticas y alertas. Cada uno se porta cuando se porta el plugin que lo usa, no en una migración masiva.

Los que llama el backend se quedan donde están, porque los invocan Studio, TaskRouter o AWS por URL y moverlos solo agrega riesgo al IVR. Son los helpers de Studio, los assets del IVR, el webhook de Telegram y los Lambdas CDK.

Los editores de admin cuyos datos lee Studio (clientes vetados, audios del IVR, mensajes de bienvenida) se portan al final y en pareja: editor, lectura de Studio y almacenamiento a la vez.

Mientras Flex siga vivo, los serverless viejos quedan congelados (solo se arreglan bugs) y se borran cuando se apague Flex.

## Considered Options

- **Helper compartido que acepte el token de Flex o el JWT de Auth0 en cada serverless.** Lo descartamos porque perpetúa dos modelos de autenticación y la configuración por AccountSid de `global-services`, en lugar del modelo por instancia.
