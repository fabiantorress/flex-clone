# Flex Clone

Escritorio de contact center propio, que reemplaza la interfaz de Twilio Flex para los agentes y supervisores de ACuba y Cuballama.

## Organización

**Tenant**:
Una marca que opera su propio contact center (ACuba, Cuballama).
_Avoid_: brand, cuenta, app, `COMPANY` (la variable de entorno de los plugins actuales que en realidad significa tenant)

**Instancia**:
Un tenant en un entorno (ACuba-dev, ACuba-prod, Cuballama-dev, Cuballama-prod). Cada instancia está totalmente aislada de las demás: tiene sus propias personas, agentes y tareas.
_Avoid_: "tenant de Auth0" (en Auth0 se llama tenant a lo que aquí es una instancia), ambiente, cuenta

**Company**:
Empresa a la que pertenece un agente dentro de un tenant (`cll`, `ac`, `hc` = HispaContact, `dg`…). Determina qué colas, skills y herramientas ve el agente.
_Avoid_: tenant, marca, empresa cliente

**Team**:
Grupo de agentes dentro de una company (por ejemplo, una tienda u oficina como ODS001).
_Avoid_: equipo de trabajo, grupo

## Personas y roles

**Agente**:
Persona que atiende tareas.
_Avoid_: worker (fuera del código de integración), operador, usuario

**Rol**:
Nivel de permisos de una persona: `agent`, `supervisor`, `admin`. Una persona puede tener varios.
_Avoid_: perfil, tipo de usuario

**Supervisor**:
Persona con rol `supervisor`, que ve y monitorea a los agentes y las colas de su alcance.

**Escuchar**:
El supervisor oye una llamada en curso sin que el agente ni el cliente lo oigan.
_Avoid_: monitorear, espiar

**Coaching**:
El supervisor habla en una llamada y solo lo oye el agente.
_Avoid_: susurro, whisper

**Intervenir**:
El supervisor habla en una llamada y lo oyen el agente y el cliente.
_Avoid_: barge, irrumpir

**Unirse** (a un chat):
El supervisor entra a un chat en curso y el cliente ve sus mensajes. Leer un chat sin que el cliente lo note no es unirse.
_Avoid_: intervenir (que es de llamadas)

## Trabajo

**Tarea**:
Unidad de trabajo que se enruta a un agente: una llamada, un chat, un callback o una tarea pasiva.
_Avoid_: interacción, ticket, caso

**Reserva**:
Oferta de una tarea a un agente concreto. El agente la acepta o la rechaza, o la reserva expira.
_Avoid_: invitación, oferta, notificación

**Rechazar**:
Que el agente decline una reserva; la tarea sigue buscando a otro agente.
_Avoid_: cancelar

**Tarea cancelada**:
Tarea que terminó sin ser atendida porque el cliente colgó o abandonó el chat antes.
_Avoid_: tarea rechazada, abandonada

**Transferir**:
Pasar una tarea en curso a otro agente o a una cola. Puede ser en frío (el agente se va enseguida) o con consulta (primero habla con el destino).
_Avoid_: derivar, reasignar

**Terminar** (un chat o una llamada):
Cortar la comunicación con el cliente. La tarea pasa a cierre.
_Avoid_: cerrar, completar, colgar (cuando se habla de la tarea)

**Cierre**:
Fase después de terminar, en la que el agente registra el motivo y las notas. La tarea sigue asignada al agente.
_Avoid_: wrap-up (en la interfaz), post-llamada

**Completar**:
Dar por finalizada una tarea después del cierre. El agente queda libre para otra.
_Avoid_: cerrar, terminar, finalizar

**Canal**:
Tipo de tarea: voz, chat, callback IVR o pasiva. Define cómo se atiende la tarea y cuántas puede llevar un agente a la vez.
_Avoid_: medio, tipo de contacto

**Chat**:
Tarea del canal de chat. Llega por web, WhatsApp, Telegram o Messenger (su **origen**); para el agente se atiende igual en todos los casos.
_Avoid_: conversación (es el objeto de Twilio que la soporta), mensaje

**Tarea pasiva**:
Tarea que no es en tiempo real y que se crea por backoffice (Bench, incidencias, CSV, encuestas). Puede esperar días.
_Avoid_: tarea offline, ticket

**Callback IVR**:
Tarea de voz en la que el sistema llama al cliente que pidió en el IVR que lo llamaran, y lo conecta con un agente.
_Avoid_: devolución de llamada, rellamada

**Skill**:
Capacidad de un agente que decide qué tareas le pueden llegar. Los agentes pueden activar o desactivar sus propias skills.
_Avoid_: habilidad, cola (una cola agrupa tareas; una skill pertenece al agente)

**Cola**:
Fila de tareas que esperan a un agente con las skills adecuadas.
_Avoid_: queue, línea

**Actividad**:
Estado declarado del agente (Disponible, Descanso, Offline…), que determina si puede recibir tareas.
_Avoid_: estado, status, presencia
