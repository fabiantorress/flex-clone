# Ciclo de vida del chat sin Interactions: Studio → BFF → TaskRouter + Conversations

Como el clon no depende de Flex (ADR 0001), los chats ya no se encolan con "Send to Flex". Los flujos de Studio conservan su lógica (horarios, clientes vetados, bienvenida, formulario previo) y al final llaman al BFF. El BFF crea la tarea en TaskRouter con el `conversationSid` y las convenciones de atributos existentes, y quita el webhook de Studio de la conversación.

El BFF se encarga del resto del ciclo de vida:

- **Al aceptar la reserva:** agrega al agente como participante.
- **Al transferir:** crea una tarea nueva; al aceptarla entra el nuevo agente y sale el anterior.
- **Al terminar el chat:** saca al agente y cierra la conversación. Si el cliente vuelve a escribir, se abre una conversación nueva que pasa otra vez por Studio.

## Considered Options

- **Interactions API (Flex activo):** la descartamos porque mantiene la dependencia de Flex.
- **BFF escuchando directamente los webhooks de Conversations:** la descartamos porque perderíamos la lógica que ya está en Studio.
