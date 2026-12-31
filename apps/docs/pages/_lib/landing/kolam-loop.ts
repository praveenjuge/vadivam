import { iconPagePath } from "../site";
import { columns, drawnTo, kolam, rows, shuffled } from "./kolam";

// One turn, in seconds: icons appear like dots being placed, the line is drawn round them, rests, then clears.
const placing = 1.2;
const drawing = 12;
const resting = 2.5;
const clearing = 0.8;
const drawn = placing + drawing;
const rested = drawn + resting;

const share = (value: number) => Math.max(0, Math.min(1, value));

export function loopKolam(
  root: HTMLElement,
  pool: string[],
  paint: (svg: SVGElement, name: string) => void,
  signal: AbortSignal,
) {
  const line = root.querySelector<SVGPathElement>("[data-kolam-line]")!;
  const dots = Array.from(root.querySelectorAll<HTMLAnchorElement>("a"));
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let turn = 0;
  let pattern = kolam(turn);
  // The first icons are on screen already, so the first turn starts with the line.
  let time = placing + 0.3;
  let settled = false;
  let hovered = false;
  let last = performance.now();
  let frame = 0;

  const place = () => {
    const names = shuffled(pool, turn);
    dots.forEach((dot, index) => {
      const name = names[index]!;
      dot.href = iconPagePath(name);
      dot.dataset.name = name;
      paint(dot.querySelector("svg")!, name);
    });
  };

  const show = () => {
    const progress = share((time - placing) / drawing);
    const eased = progress - Math.sin(2 * Math.PI * progress) * 0.04;
    line.setAttribute("d", drawnTo(pattern, progress >= 1 ? 1 : eased));
    const left = 1 - share((time - rested) / clearing);
    line.style.opacity = String(progress > 0 ? left : 0);
    const moving = time < placing + 0.3 || left < 1;
    if (settled && !moving) return;
    settled = !moving;
    dots.forEach((dot, index) => {
      const delay =
        ((index % columns) / columns) * 0.6 +
        (Math.floor(index / columns) / rows) * 0.3;
      dot.style.opacity = String(Math.min(left, share((time - delay) / 0.3)));
    });
  };

  const step = (now: number) => {
    frame = requestAnimationFrame(step);
    const passed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (calm.matches) {
      if (time !== drawn) {
        time = drawn;
        settled = false;
        show();
      }
      return;
    }
    const { bottom, top } = root.getBoundingClientRect();
    if (bottom < 0 || top > innerHeight) return;
    const before = time;
    time += passed;
    if (hovered && time > rested && before <= rested) time = rested;
    if (time >= rested + clearing) {
      turn += 1;
      pattern = kolam(turn);
      time = 0;
      place();
    }
    show();
  };

  root.addEventListener("pointerenter", (event) => {
    hovered = event.pointerType === "mouse";
  });
  root.addEventListener("pointerleave", () => {
    hovered = false;
  });
  frame = requestAnimationFrame(step);
  signal.addEventListener("abort", () => cancelAnimationFrame(frame));
}
