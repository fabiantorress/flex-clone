import { useEffect, useRef } from "react";
import { useSession } from "../../session/SessionProvider";
import { startHeartbeat, type Heartbeat } from "./heartbeat";

/** Componente de fondo: corre el heartbeat mientras hay sesión. */
export function HeartbeatRunner() {
  const { bff, worker } = useSession();
  const available = worker?.available ?? false;
  const availableRef = useRef(available);
  const heartbeatRef = useRef<Heartbeat | null>(null);

  useEffect(() => {
    const heartbeat = startHeartbeat({
      send: (body) => bff.post("/api/heartbeat", body),
      isAvailable: () => availableRef.current,
      appVersion: __APP_VERSION__,
    });
    heartbeatRef.current = heartbeat;
    return () => heartbeat.stop();
  }, [bff]);

  useEffect(() => {
    availableRef.current = available;
    if (available) heartbeatRef.current?.nudge();
  }, [available]);

  return null;
}
