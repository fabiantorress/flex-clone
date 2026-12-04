import { Grid3x3, Mic, MicOff, Pause, PhoneOff, Play } from "lucide-react";
import { useState } from "react";
import { Button } from "../components/ui/button";
import { useSession } from "../session/SessionProvider";
import type { TaskView } from "../session/workerConnection";
import { useTasks } from "./TasksProvider";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];

/** Controles de la llamada de una tarea de voz: mute, espera, teclado y colgar. */
export function CallControls({ task }: { task: TaskView }) {
  const { phoneState } = useSession();
  const { run, onHold, busy } = useTasks();
  const [keypad, setKeypad] = useState(false);
  const call = phoneState.calls[task.taskSid];
  const held = onHold[task.taskSid] ?? false;

  if (!phoneState.ready && !call) {
    return (
      <p className="text-sm text-muted-foreground">
        {phoneState.error ? `Teléfono del navegador: ${phoneState.error}` : "Conectando el teléfono del navegador…"}
      </p>
    );
  }
  if (!call || call.status === "closed") {
    return task.status === "accepted" ? (
      <p className="text-sm text-muted-foreground">
        {call ? "La llamada terminó." : "Conectando la llamada…"}
      </p>
    ) : null;
  }

  const holdKey = `hold:${task.taskSid}`;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        {call.status === "connecting" ? "Conectando…" : held ? "Cliente en espera" : "En llamada"}
        {call.muted && " · micrófono silenciado"}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void run("ToggleMute", { taskSid: task.taskSid })}>
          {call.muted ? <MicOff /> : <Mic />}
          {call.muted ? "Activar micrófono" : "Silenciar"}
        </Button>
        <Button
          variant="outline"
          disabled={busy[holdKey] || call.status !== "open"}
          onClick={() => void run(held ? "UnholdCall" : "HoldCall", { taskSid: task.taskSid }, holdKey)}
        >
          {held ? <Play /> : <Pause />}
          {held ? "Retomar" : "Poner en espera"}
        </Button>
        <Button variant="outline" aria-pressed={keypad} onClick={() => setKeypad((k) => !k)}>
          <Grid3x3 /> Teclado
        </Button>
        <Button variant="destructive" onClick={() => void run("HangupCall", { taskSid: task.taskSid })}>
          <PhoneOff /> Colgar
        </Button>
      </div>
      {keypad && (
        <div className="grid w-48 grid-cols-3 gap-2" aria-label="Teclado">
          {KEYS.map((key) => (
            <Button
              key={key}
              variant="outline"
              className="text-base"
              onClick={() => void run("SendDTMF", { taskSid: task.taskSid, digits: key })}
            >
              {key}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
