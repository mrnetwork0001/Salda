"use client";

import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

/** Whether the visitor asked for reduced motion. */
export function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(mq.matches);
    const on = () => setReduce(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduce;
}

/**
 * True while the element is on screen and the tab is visible: loops run only then, so nothing animates off-screen.
 */
export function useLive(ref: RefObject<Element | null>): boolean {
  const [onScreen, setOnScreen] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      setOnScreen(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  useEffect(() => {
    const on = () => setTabVisible(document.visibilityState === "visible");
    on();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  return onScreen && tabVisible;
}

/** A clock in seconds that advances only while `running`, wrapping at `cycle`, and resumes where it paused. */
export function useLoopClock(running: boolean, cycle: number, fps = 30): number {
  const [t, setT] = useState(0);
  const at = useRef(0);
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = performance.now();
    let shown = at.current;
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      at.current = (at.current + dt) % cycle;
      if (Math.abs(at.current - shown) >= 1 / fps || at.current < shown) {
        shown = at.current;
        setT(at.current);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [running, cycle, fps]);
  return t;
}
