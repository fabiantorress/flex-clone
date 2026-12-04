/**
 * Zonas con nombre donde los módulos inyectan componentes (ADR 0003).
 * La lista sale de lo que usa `callcentrever2`; no se agrega una zona hasta que
 * algo la necesite.
 */
export const SLOTS = {
  /** Encabezado principal, a la derecha del logo. */
  MainHeader: "main-header",
  /** Pantalla del agente cuando no tiene ninguna tarea seleccionada. */
  NoTasksCanvas: "no-tasks-canvas",
  /** Encabezado de la tarea seleccionada. (M2) */
  TaskCanvasHeader: "task-canvas-header",
  /** Cuerpo de la tarea seleccionada, por ejemplo para banners. (M2) */
  TaskCanvasBody: "task-canvas-body",
  /** Panel de cliente a la derecha. (M2) */
  CustomerPanel: "customer-panel",
  /** Contenido extra de cada ítem de la lista de tareas. (M2) */
  TaskListItem: "task-list-item",
  /** Acciones junto al input del chat. (M3) */
  MessageInputActions: "message-input-actions",
  /** Contenido extra de cada burbuja de mensaje. (M3) */
  MessageBubble: "message-bubble",
  /** Paneles del agente seleccionado en Teams. (M5) */
  TeamsWorkerSkills: "teams-worker-skills",
  TeamsWorkerProfile: "teams-worker-profile",
} as const;

export type SlotName = (typeof SLOTS)[keyof typeof SLOTS];
