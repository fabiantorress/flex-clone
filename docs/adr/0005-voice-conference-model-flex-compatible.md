# Voz por conferencia, con los mismos atributos de tarea que escribe Flex

Cada llamada atendida es una conferencia de Twilio. El clon escribe en la tarea los mismos atributos que Flex: `conference.sid` y `conference.participants.worker` / `customer`. Los nombres vienen de Flex y no son nuestros, pero de ellos dependen el hold, las transferencias, el monitoreo del supervisor, el plugin `HoldCountdown` y el Lambda de eventos de TaskRouter. Mantenerlos permite convivir con Flex durante la migración y portar los plugins sin cambios.

**Pendiente:** cómo se graban las llamadas. Probablemente hoy las graba un ajuste de Flex, y ese ajuste no aplica a las conferencias que crea el clon. Hay que resolverlo antes de que un agente de prod atienda llamadas desde el clon.
