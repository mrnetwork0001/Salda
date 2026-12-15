"use client";

import { useEffect } from "react";

/**
 * The landing page's motion driver, rendered once. It reveals [data-reveal] blocks as they scroll in, lights cards
 * ([data-spotlight]) under the pointer, nudges [data-magnetic] buttons toward it, and tracks scroll for the nav.
 * Anything already on screen is revealed before the hidden state switches on, so nothing visible blinks.
 */
export function MotionRoot() {
  useEffect(() => {
    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cleanups: (() => void)[] = [];

    // Nav: a shadow once scrolled, and a progress line along its bottom edge.
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        if (y > 8) root.dataset.scrolled = "1";
        else delete root.dataset.scrolled;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        root.style.setProperty("--scroll-progress", max > 0 ? String(Math.min(1, y / max)) : "0");
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    cleanups.push(() => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      delete root.dataset.scrolled;
      root.style.removeProperty("--scroll-progress");
    });

    // Scroll reveal.
    if (!reduce && "IntersectionObserver" in window) {
      const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
      const vh = window.innerHeight;
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (r.top < vh && r.bottom > 0) el.classList.add("in");
      }
      root.classList.add("js-reveal");
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) {
              e.target.classList.add("in");
              io.unobserve(e.target);
            }
          }
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
      );
      for (const el of els) if (!el.classList.contains("in")) io.observe(el);
      cleanups.push(() => {
        io.disconnect();
        root.classList.remove("js-reveal");
      });
    }

    if (!reduce && window.matchMedia("(hover: hover)").matches) {
      // A soft light that follows the pointer inside cards.
      const onMove = (e: PointerEvent) => {
        const el = (e.target as Element | null)?.closest?.<HTMLElement>("[data-spotlight]");
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${e.clientX - r.left}px`);
        el.style.setProperty("--my", `${e.clientY - r.top}px`);
      };
      document.addEventListener("pointermove", onMove, { passive: true });
      cleanups.push(() => document.removeEventListener("pointermove", onMove));

      // Buttons that lean a few pixels toward the pointer.
      for (const el of Array.from(document.querySelectorAll<HTMLElement>("[data-magnetic]"))) {
        const move = (e: PointerEvent) => {
          const r = el.getBoundingClientRect();
          const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
          const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
          el.style.setProperty("--mag-x", `${(dx * 6).toFixed(1)}px`);
          el.style.setProperty("--mag-y", `${(dy * 4).toFixed(1)}px`);
        };
        const leave = () => {
          el.style.setProperty("--mag-x", "0px");
          el.style.setProperty("--mag-y", "0px");
        };
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerleave", leave);
        cleanups.push(() => {
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerleave", leave);
        });
      }
    }

    return () => cleanups.forEach((fn) => fn());
  }, []);

  return null;
}
