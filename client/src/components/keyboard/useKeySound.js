import { useCallback, useEffect, useRef } from "react";

const AUDIO_URL = "/keyboard_audio.m4a";
const SLICE_STARTS = [0.255, 0.335, 0.735, 1.035, 1.355, 1.655];
const SLICE_DURATION = 0.075;

export default function useKeySound(volume = 0.5) {
  const ctxRef = useRef(null);
  const gainRef = useRef(null);
  const bufferRef = useRef(null);
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  useEffect(() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      console.warn("Web Audio API is not supported in this browser.");
      return;
    }

    const ctx = new AudioCtx();
    const gain = ctx.createGain();
    gain.gain.value = Math.max(0, Math.min(1, volumeRef.current));
    gain.connect(ctx.destination);

    ctxRef.current = ctx;
    gainRef.current = gain;

    const controller = new AbortController();
    let cancelled = false;

    fetch(AUDIO_URL, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} loading ${AUDIO_URL}`);
        }
        return res.arrayBuffer();
      })
      .then((data) => {
        if (cancelled || ctx.state === "closed") return null;
        return ctx.decodeAudioData(data);
      })
      .then((decoded) => {
        if (!cancelled && decoded) {
          bufferRef.current = decoded;
        }
      })
      .catch((err) => {
        if (cancelled || err?.name === "AbortError") return;
        console.warn("Failed to load keyboard click sound:", err);
      });

    return () => {
      cancelled = true;
      controller.abort();
      bufferRef.current = null;
      gainRef.current = null;
      ctxRef.current = null;
      ctx.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (gainRef.current) {
      gainRef.current.gain.value = Math.max(0, Math.min(1, volume));
    }
  }, [volume]);

  const play = useCallback(() => {
    const ctx = ctxRef.current;
    const gain = gainRef.current;
    const buffer = bufferRef.current;
    if (!ctx || !gain || !buffer || ctx.state === "closed") return;

    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const start = SLICE_STARTS[Math.floor(Math.random() * SLICE_STARTS.length)];
    if (start >= buffer.duration) return;

    const duration = Math.min(SLICE_DURATION, buffer.duration - start);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    source.onended = () => source.disconnect();
    source.start(0, start, duration);
  }, []);

  return play;
}
