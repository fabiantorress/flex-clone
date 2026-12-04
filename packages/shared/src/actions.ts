/**
 * Acciones del bus (ADR 0003): cada una admite listeners `before`/`after` y se
 * puede reemplazar. Los nombres siguen los de Flex para que portar los plugins
 * sea mecánico (`beforeAcceptTask`, `beforeCompleteTask`, `beforeHoldCall`…).
 */
export interface ActionPayloads {
  SetActivity: { activitySid: string };
  UpdateSkills: { skills: string[] };
  Logout: Record<string, never>;

  /** Elegir qué tarea se ve en el centro. */
  SelectTask: { taskSid: string | null };
  /** Aceptar una tarea ofrecida (reserva pendiente). */
  AcceptTask: { reservationSid: string };
  /** Rechazar una tarea ofrecida; sigue buscando a otro agente. */
  RejectTask: { reservationSid: string };
  /** Terminar: cortar con el cliente y pasar la tarea a cierre. */
  WrapupTask: { reservationSid: string };
  /** Completar después del cierre: el agente queda libre. */
  CompleteTask: { reservationSid: string };

  HoldCall: { taskSid: string };
  UnholdCall: { taskSid: string };
  ToggleMute: { taskSid: string };
  HangupCall: { taskSid: string };
  SendDTMF: { taskSid: string; digits: string };
}

export type ActionName = keyof ActionPayloads;
