import { useEffect, useRef } from "react";
import { API_URL, saveStudyTime } from "./api";
import type { Stats } from "./api";

// Count foreground time in learning tools, pause after 2 minutes without activity.
// Cumulative, per-session reports are idempotent, so retrying does not double count.
export function useStudyTime(active: boolean, onStats: (stats: Stats) => void) {
  const session = useRef(crypto.randomUUID());
  const seconds = useRef(0);
  const saved = useRef(0);
  const update = useRef(onStats);

  useEffect(() => { update.current = onStats; }, [onStats]);

  useEffect(() => {
    async function flush() {
      const total = seconds.current;
      if (total <= saved.current) return;
      try {
        const stats = await saveStudyTime(session.current, total);
        saved.current = Math.max(saved.current, total);
        update.current(stats);
      } catch {
        // The next successful report includes the unsaved seconds.
      }
    }
    function keepalive() {
      if (seconds.current <= saved.current) return;
      void fetch(API_URL + "/stats/study-time", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: session.current, seconds: seconds.current }),
        keepalive: true,
      }).catch(() => {});
    }
    const flushTimer = window.setInterval(() => { void flush(); }, 15000);
    window.addEventListener("pagehide", keepalive);
    return () => {
      window.clearInterval(flushTimer);
      window.removeEventListener("pagehide", keepalive);
      keepalive();
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    let lastActivity = Date.now();
    const touch = () => { lastActivity = Date.now(); };
    const events = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "focus"];
    events.forEach(event => window.addEventListener(event, touch, { passive: true }));

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && document.hasFocus()
        && Date.now() - lastActivity < 120000 && seconds.current < 86400) {
        seconds.current += 1;
      }
    }, 1000);
    function flush() {
      const total = seconds.current;
      if (total > saved.current) {
        void saveStudyTime(session.current, total).then(stats => {
          saved.current = Math.max(saved.current, total);
          update.current(stats);
        }).catch(() => {});
      }
    }
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.clearInterval(timer);
      events.forEach(event => window.removeEventListener(event, touch));
      document.removeEventListener("visibilitychange", flush);
      flush();
    };
  }, [active]);
}
