import { useCallback, useEffect, useRef, useState } from "react";

/** A countdown based on elapsed time, including time spent in a background tab. */
export function useCountdown(duration: number, onFinish?: () => void) {
  const [seconds, setSeconds] = useState(duration);
  const [running, setRunning] = useState(false);
  const remaining = useRef(duration * 1000);
  const deadline = useRef<number | null>(null);
  const previousDuration = useRef(duration);
  const finish = useRef(onFinish);
  useEffect(() => {
    finish.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    if (!running) return;
    const tick = () => {
      if (deadline.current === null) return;
      remaining.current = Math.max(0, deadline.current - Date.now());
      setSeconds(Math.ceil(remaining.current / 1000));
      if (remaining.current === 0) {
        deadline.current = null;
        setRunning(false);
        finish.current?.();
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [running]);

  const toggle = useCallback(() => {
    if (deadline.current !== null) {
      remaining.current = Math.max(0, deadline.current - Date.now());
      deadline.current = null;
      setSeconds(Math.ceil(remaining.current / 1000));
      setRunning(false);
    } else {
      if (remaining.current <= 0) remaining.current = duration * 1000;
      deadline.current = Date.now() + remaining.current;
      setSeconds(Math.ceil(remaining.current / 1000));
      setRunning(true);
    }
  }, [duration]);

  const reset = useCallback(() => {
    deadline.current = null;
    remaining.current = duration * 1000;
    setSeconds(duration);
    setRunning(false);
  }, [duration]);

  useEffect(() => {
    if (previousDuration.current !== duration) {
      previousDuration.current = duration;
      reset();
    }
  }, [duration, reset]);

  return { seconds, running, toggle, reset };
}
