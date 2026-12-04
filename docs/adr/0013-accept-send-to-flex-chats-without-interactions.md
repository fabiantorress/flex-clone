# El clon atiende también los chats que entran por "Send to Flex", sin Interactions API

Los chats son lo más importante para atención al cliente y no pueden esperar a que se reescriban los flujos de Studio (ADR 0006). Por eso el clon atiende **también** los chats que hoy crea "Send to Flex", sin usar la Interactions API:

1. **Aceptar:** acepta la reserva por TaskRouter, así que la tarea queda asignada al agente igual que en Flex. Después el BFF agrega al agente como **participante** de la conversación (`conversationSid` de la tarea), con su identity de worker, que es la misma que usaría Flex. La operación es idempotente: si ya es participante, no hace nada.
2. **Chatear:** el agente usa el SDK de Conversations con su identity. Sus mensajes salen con origen SDK, como los de Flex, y por eso los bridges que solo reenvían esos (Telegram) siguen funcionando.
3. **Terminar:** el BFF pasa la tarea a cierre y **después** cierra la conversación. Si cerrar la conversación falla, queda abierta, que es recuperable; una tarea huérfana que bloquea a un agente no lo es. Es la misma regla que la consola de emergencia (`emergency-chat-console`).

## Considered Options

- **Esperar a reescribir Studio (ADR 0006) para atender chats en el clon.** La descartamos porque deja fuera lo más importante durante toda la migración.
- **Usar la Interactions API para unir al agente y cerrar el chat.** La descartamos porque mantiene la dependencia de Flex (ADR 0001).
- **Escribir en la conversación sin aceptar la tarea, como la consola de emergencia.** La descartamos porque la tarea quedaría sin asignar, sin capacidad ni métricas. Esa consola existe para cuando Flex no funciona.

## Consequences

- El registro de la interacción en Flex (Interactions) no se cierra. Si algo del lado de Flex dependiera de ese cierre, habría que verlo en la prueba.
- La regla de convivencia del ADR 0008 se relaja: los chats de "Send to Flex" pueden ir a agentes de Flex o del clon.
