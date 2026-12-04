# Convivencia con Flex: ruteo por el atributo `desktop`

Mientras Flex y el clon conviven en el mismo workspace, cada worker tiene `desktop: "flex" | "clone"`. El BFF lo pone en `clone` la primera vez que el agente inicia sesión en el clon. Las tareas de chat que crea el BFF llevan `desktop: "clone"`, y los workflows de TaskRouter las envían solo a workers del clon. Las que entran por "Send to Flex" van solo a workers de Flex, porque cada app sabe unir al agente a la conversación solo con su propio mecanismo: Interactions en Flex, el BFF en el clon. Las llamadas van a cualquiera.

Los agentes migran uno por uno. Cada flujo de chat de Studio se cambia al BFF cuando hay suficientes agentes en el clon cubriendo sus colas. El atributo y los filtros se eliminan cuando se apaga Flex.

El chat web no puede pasar al clon hasta que se adapte la app del webchat, que es otro proyecto. Hoy inicia cada chat con `flex-api.twilio.com/v2/WebChats`, que solo existe con Flex. Mientras tanto, los chats web siguen en Flex, y WhatsApp y Telegram pueden migrar.

**Actualización (ADR 0013):** el clon también atiende los chats que entran por "Send to Flex" (acepta la reserva y entra a la conversación como participante, sin Interactions). Esos chats pueden ir a agentes de cualquiera de las dos apps; el filtro por `desktop` queda solo para las tareas que la app de Flex no sabría atender.
