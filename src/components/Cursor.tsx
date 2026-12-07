import { useEffect, useRef } from "react";

type Mode = "" | "link" | "range" | "view" | "text";

/** What the custom cursor should look like over this element. */
function modeFor(el: Element | null): Mode {
  if (!el) return "";
  if (el.closest('input:not([type="range"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]')) return "text";
  if (el.closest('input[type="range"]')) return "range";
  if (el.closest(".photo-frame, .director-frame, .sidemap.draggable, canvas")) return "view";
  if (el.closest('a, button, select, summary, label, [role="button"], .chip, .option')) return "link";
  return "";
}

/**
 * A camera-style cursor for mouse and trackpad users: a glowing dot with a lens ring that trails behind it.
 * The ring grows over anything clickable, becomes an AF bracket over the photo and 3D views, turns into a
 * grip on sliders, and squeezes like a shutter on click. Touch screens and text fields keep the normal cursor.
 */
export default function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!window.matchMedia?.("(pointer: fine)").matches) return;
    const root = document.documentElement;
    root.classList.add("has-cursor");
    let mode: Mode = "";

    const setMode = (m: Mode) => {
      if (m === mode) return;
      mode = m;
      ring.current!.dataset.mode = m;
      dot.current!.dataset.mode = m;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      // the dot follows exactly; the ring trails it through a short CSS transition (no animation loop needed)
      const t = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      dot.current!.style.transform = t;
      ring.current!.style.transform = t;
      root.classList.remove("cursor-hidden");
      setMode(modeFor(e.target as Element));
    };
    const down = () => root.classList.add("cursor-press");
    const up = () => root.classList.remove("cursor-press");
    const leave = () => root.classList.add("cursor-hidden");

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    document.addEventListener("pointerleave", leave);
    window.addEventListener("blur", leave);
    return () => {
      root.classList.remove("has-cursor", "cursor-press", "cursor-hidden");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      document.removeEventListener("pointerleave", leave);
      window.removeEventListener("blur", leave);
    };
  }, []);

  return (
    <>
      <div className="cursor-ring" ref={ring} aria-hidden="true"><i /></div>
      <div className="cursor-dot" ref={dot} aria-hidden="true" />
    </>
  );
}
