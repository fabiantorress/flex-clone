# Reemplazar Flex por una app propia sobre Twilio, sin depender de ninguna función de Flex

Reemplazamos la interfaz de Flex (la de agentes y supervisores) por una app propia. El ruteo y los canales siguen en Twilio, que se usa directamente: TaskRouter, Conversations, Voice JS SDK, Sync y Studio. El clon **no depende de nada que solo exista con Flex**: ni la Interactions API, ni "Send to Flex", ni las Sync maps de Insights, ni el SSO de Flex, ni Flex Insights. Así puede funcionar en una cuenta sin Flex. Los motivos son eliminar el costo de licencia de Flex y tener control total, sin reescribir el ruteo, el IVR ni las integraciones.

Se usan las mismas 4 cuentas de Twilio de hoy, con sus números, senders de WhatsApp, Studio, workspace y workers. Flex sigue funcionando para los agentes que todavía no migraron y se apaga cuando terminen todos. Crear cuentas nuevas sin Flex obligaría a migrar números y a volver a registrar los senders de WhatsApp ante Meta.

## Considered Options

- **Reemplazar también ruteo, chat y voz.** Lo descartamos porque son meses de trabajo y obligaría a rehacer Studio, el IVR y los serverless.
- **Dejar Flex activo y usar la Interactions API para el ciclo de vida de los chats.** Lo descartamos porque mantiene la dependencia y el costo de Flex.

## Consequences

- Hay que reconstruir:
  - la emisión de tokens tras el login;
  - la creación de workers;
  - la creación de tareas de chat, que hoy hace "Send to Flex";
  - unir y sacar al agente de la conversación, y cerrarla;
  - la vista Teams, el monitoreo, las colas en tiempo real y el discado saliente.
- Flex Insights (reportes históricos) queda fuera.
