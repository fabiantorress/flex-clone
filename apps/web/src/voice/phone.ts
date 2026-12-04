import { Call, Device } from "@twilio/voice-sdk";
import { CallExpectations } from "./expectations";

/** Estado de la llamada de una tarea de voz, tal como la ve el agente. */
export interface CallState {
  taskSid: string;
  callSid: string | null;
  status: "connecting" | "open" | "closed";
  muted: boolean;
}

export interface PhoneSnapshot {
  ready: boolean;
  error: string | null;
  calls: Record<string, CallState>;
}

type Listener = (snapshot: PhoneSnapshot) => void;

/**
 * Teléfono del navegador (Voice SDK). Recibe las llamadas que TaskRouter hace al
 * aceptar una tarea de voz y las asocia a su tarea. Mute, DTMF y colgar son
 * locales; la espera la hace el BFF (participante de la conferencia).
 */
export interface Phone {
  snapshot(): PhoneSnapshot;
  /** Avisar que se aceptó una tarea de voz: su llamada se contesta sola. */
  expectCall(taskSid: string): void;
  cancelExpectation(taskSid: string): void;
  setMuted(taskSid: string, muted: boolean): void;
  sendDigits(taskSid: string, digits: string): void;
  hangup(taskSid: string): void;
  updateToken(token: string): void;
  /** Se llama cuando la llamada de una tarea queda conectada (con su CallSid). */
  onCallOpen(listener: (call: { taskSid: string; callSid: string }) => void): () => void;
  subscribe(listener: Listener): () => void;
  destroy(): void;
}

export function createPhone(token: string): Phone {
  const device = new Device(token, {
    // Avisa antes de cerrar la pestaña con una llamada en curso.
    closeProtection: "Hay una llamada en curso.",
    codecPreferences: [Call.Codec.Opus, Call.Codec.PCMU],
  });
  const expectations = new CallExpectations();
  const calls = new Map<string, { call: Call; state: CallState }>();
  const listeners = new Set<Listener>();
  const openListeners = new Set<(call: { taskSid: string; callSid: string }) => void>();
  let state: PhoneSnapshot = { ready: false, error: null, calls: {} };

  const emit = () => {
    state = {
      ...state,
      calls: Object.fromEntries([...calls].map(([taskSid, c]) => [taskSid, { ...c.state }])),
    };
    for (const listener of listeners) listener(state);
  };

  device.on("registered", () => {
    state = { ...state, ready: true, error: null };
    emit();
  });
  device.on("unregistered", () => {
    state = { ...state, ready: false };
    emit();
  });
  device.on("error", (error: { message?: string }) => {
    state = { ...state, error: error?.message ?? "Error del teléfono del navegador" };
    emit();
  });
  device.on("incoming", (call: Call) => {
    const taskSid = expectations.claim();
    if (!taskSid) {
      console.warn("Llamada entrante que no corresponde a ninguna tarea aceptada; se rechaza.");
      call.reject();
      return;
    }
    const entry = {
      call,
      state: { taskSid, callSid: call.parameters.CallSid ?? null, status: "connecting", muted: false } as CallState,
    };
    calls.set(taskSid, entry);
    call.on("accept", () => {
      entry.state.status = "open";
      entry.state.callSid = call.parameters.CallSid ?? entry.state.callSid;
      emit();
      if (entry.state.callSid) {
        for (const listener of openListeners) listener({ taskSid, callSid: entry.state.callSid });
      }
    });
    call.on("mute", (muted: boolean) => {
      entry.state.muted = muted;
      emit();
    });
    const close = () => {
      entry.state.status = "closed";
      emit();
    };
    call.on("disconnect", close);
    call.on("cancel", close);
    call.on("reject", close);
    call.accept();
    emit();
  });

  void device.register().catch((error: Error) => {
    state = { ...state, error: error.message };
    emit();
  });

  const callOf = (taskSid: string) => calls.get(taskSid)?.call;

  return {
    snapshot: () => state,
    expectCall: (taskSid) => expectations.expect(taskSid),
    cancelExpectation: (taskSid) => expectations.cancel(taskSid),
    setMuted: (taskSid, muted) => callOf(taskSid)?.mute(muted),
    sendDigits: (taskSid, digits) => callOf(taskSid)?.sendDigits(digits),
    hangup: (taskSid) => callOf(taskSid)?.disconnect(),
    updateToken: (newToken) => device.updateToken(newToken),
    onCallOpen(listener) {
      openListeners.add(listener);
      return () => openListeners.delete(listener);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    destroy: () => device.destroy(),
  };
}
