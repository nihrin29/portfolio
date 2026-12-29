// The little pink cat.
// It sleeps on my desk, wakes up, jumps down onto the yellow, trots a few steps, and sits licking its paw.
// Three pictures (sleep, jump, lick) are swapped at the right moments, and the jump is a curve.

// everything is wrapped in { } so its names (like lerp) don't clash with transition.js
{
const cat = document.getElementById("cat");
const catImg = cat.querySelector("img");
const pics = {
  sleep: { src: "images/cat-sleep.png", w: 684, h: 488 },   // sizes of the cut-out pictures
  jump:  { src: "images/cat-jump.png",  w: 686, h: 663 },
  lick:  { src: "images/cat-lick.png",  w: 510, h: 592 },
};
// load all three first, so swapping is instant
Object.values(pics).forEach((p) => { new Image().src = p.src; });

const stageEl = document.querySelector(".stage");
const yellowEl = document.querySelector(".pond-yellow");

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// where the cat sits on the desk, and where it lands on the yellow (bottom-middle of the cat)
function spots() {
  const s = stageEl.getBoundingClientRect();
  const y = yellowEl.getBoundingClientRect();
  return {
    scale: s.height / 2200,                              // picture pixels -> screen pixels
    desk:  { x: s.left + s.width * 0.36, y: s.bottom - s.height * 0.08 },
    land:  { x: y.left + y.width * 0.30, y: y.bottom - y.height * 0.25 },   // where it lands
    floor: { x: y.left + y.width * 0.12, y: y.bottom - y.height * 0.25 },   // where it walks to and sits
  };
}

let current = "";
function show(name, x, y, scale, rotate = 0, squash = 1) {
  const p = pics[name];
  if (current !== name) { catImg.src = p.src; current = name; }
  const w = p.w * scale, h = p.h * scale;
  catImg.style.width = w + "px";
  // place it by its bottom-middle point; squash makes it breathe
  cat.style.transform =
    `translate(${x - w / 2}px, ${y - h}px) rotate(${rotate}deg) scaleY(${squash})`;
  cat.style.transformOrigin = `${w / 2}px ${h}px`;
}

// timeline (seconds)
const SLEEP_END = 4;     // sleeps for 4 seconds
const JUMP_END = 4.7;    // the jump takes 0.7 seconds
const WALK_END = 6.3;    // then it trots to its spot for 1.6 seconds
let start = null;

function frame(now) {
  if (start === null) start = now;
  const t = (now - start) / 1000;
  const { scale, desk, land, floor } = spots();

  if (t < SLEEP_END) {
    // asleep: slow breathing
    show("sleep", desk.x, desk.y, scale, 0, 1 + Math.sin(t * 2.4) * 0.012);
  } else if (t < JUMP_END) {
    // the jump: a little hop up first, then down in a curve
    const p = clamp((t - SLEEP_END) / (JUMP_END - SLEEP_END), 0, 1);
    const x = lerp(desk.x, land.x, p);
    const y = lerp(desk.y, land.y, p * p) - Math.sin(p * Math.PI) * 50;
    show("jump", x, y, scale, lerp(-8, 6, p));
  } else if (t < WALK_END) {
    // trotting along the floor: small light steps (it lifts a tiny bit on each step)
    const p = (t - JUMP_END) / (WALK_END - JUMP_END);
    const x = lerp(land.x, floor.x, p);
    const step = Math.abs(Math.sin(p * Math.PI * 4)) * 4;   // 4 little steps
    show("jump", x, floor.y - step, scale, 0);
  } else {
    // sits still and licks its paw (no wobbling)
    show("lick", floor.x, floor.y, scale);
  }
  requestAnimationFrame(frame);
}

if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  // no animation: just show it sitting on the yellow
  const { scale, floor } = spots();
  show("lick", floor.x, floor.y, scale);
} else {
  requestAnimationFrame(frame);
}
}
