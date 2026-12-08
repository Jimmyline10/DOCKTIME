"use client";

/**
 * Sonido de notificación generado con Web Audio (sin archivos): campanita de dos tonos,
 * suave y clara. Los navegadores exigen una interacción previa del usuario para reproducir
 * audio, por eso el contexto se "desbloquea" con el primer clic o tecla.
 */
let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

export function unlockAudio() {
  const c = context();
  if (c && c.state === "suspended") void c.resume();
}

function tone(c: AudioContext, freq: number, start: number, duration: number, gain: number) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, start);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  // Armónico suave para un timbre de "campana".
  const osc2 = c.createOscillator();
  const g2 = c.createGain();
  osc2.type = "sine";
  osc2.frequency.setValueAtTime(freq * 2, start);
  g2.gain.setValueAtTime(0.0001, start);
  g2.gain.exponentialRampToValueAtTime(gain * 0.25, start + 0.015);
  g2.gain.exponentialRampToValueAtTime(0.0001, start + duration * 0.6);
  osc.connect(g).connect(c.destination);
  osc2.connect(g2).connect(c.destination);
  osc.start(start);
  osc2.start(start);
  osc.stop(start + duration + 0.05);
  osc2.stop(start + duration + 0.05);
}

export function playNotificationSound() {
  const c = context();
  if (!c) return;
  if (c.state === "suspended") void c.resume();
  const t = c.currentTime + 0.02;
  tone(c, 880, t, 0.35, 0.18); // La5
  tone(c, 1318.5, t + 0.16, 0.6, 0.16); // Mi6
}
