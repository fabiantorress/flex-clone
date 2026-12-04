/**
 * Timbre mientras haya una tarea ofrecida. Se genera con Web Audio para no
 * depender de archivos; los sonidos propios de `callcentrever2`
 * (FLEX_URL_ALERT_SOUND*) llegan con su módulo. Devuelve una función para callarlo.
 */
export function startRinging(intervalMs = 2500): () => void {
  const AudioCtx =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return () => {};

  let ctx: AudioContext | null = null;
  const ring = () => {
    try {
      ctx ??= new AudioCtx();
      const start = ctx.currentTime;
      for (const [offset, freq] of [
        [0, 880],
        [0.25, 660],
      ] as const) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, start + offset);
        gain.gain.exponentialRampToValueAtTime(0.2, start + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.22);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start + offset);
        osc.stop(start + offset + 0.25);
      }
    } catch {
      // El navegador puede bloquear el audio hasta que el usuario interactúe.
    }
  };

  ring();
  const timer = setInterval(ring, intervalMs);
  return () => {
    clearInterval(timer);
    void ctx?.close().catch(() => {});
  };
}
