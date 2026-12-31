// transition.js: what happens when you click the room.
//
// The story, in seconds after the click:
//   0.0 - 1.2  MELT:  the room ripples and melts, and a see-through blue water tint fades in
//                     (the room keeps wobbling underneath, like looking down into water)
//   0.9 - 2.6  EMERGE: a tiny fish, still the blue of my sweater, swims out of me
//                     as I fade into the water; it grows and its colour turns into
//                     the fish's own colours (the fish is me!)
//   2.6 - 5.2  SWIM:  the fish swims one loose loop; its body bends and it leaves ripples
//   5.2 - 6.0  OPEN:  the fish dives, a ripple spreads out from that spot, and page 2
//                     opens inside the growing ripple
//
// The fish is drawn on a <canvas>. Its body is a chain of points (a "spine"):
// the head goes where we steer it, and every other point follows the one in front of it.
// That is what makes the body bend like a real fish instead of moving like a stiff picture.

const stage = document.querySelector(".stage");
const home = document.querySelector(".home");
const pond = document.getElementById("pond");   // the small pond under the room
const water = document.getElementById("water");
const canvas = document.getElementById("waterCanvas");
const ctx = canvas.getContext("2d");
const noise = document.getElementById("liquifyNoise");
const melt = document.getElementById("liquifyMap");
const page2 = document.getElementById("page2");

let playing = false;

// ---------- small helpers ----------
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const step = (t, start, end) => clamp((t - start) / (end - start));  // 0 -> 1 during [start, end]
const ease = (p) => p * p * (3 - 2 * p);                              // smooth start and stop
const lerp = (a, b, p) => a + (b - a) * p;

// where my sweater is on screen (the fish comes out of me, and its colour matches my sweater)
const me = document.querySelector(".me");
function sweaterOnScreen() {
  const r = me.getBoundingClientRect();
  return { x: r.left + r.width * 0.72, y: r.top + r.height * 0.7 };
}

// ---------- ripples ----------
const ripples = [];
function addRipple(x, y, t, size = 1) { ripples.push({ x, y, t0: t, size }); }
function drawRipples(t) {
  for (const r of ripples) {
    const age = t - r.t0;
    if (age < 0 || age > 1.8) continue;
    const p = age / 1.8;
    // two rings: a bright one and a soft one just inside it
    for (const [k, w] of [[1, 1.6], [0.72, 1]]) {
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 90 * r.size * p * k, 60 * r.size * p * k, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.8})`;
      ctx.lineWidth = w;
      ctx.stroke();
    }
  }
}

// ---------- the fish ----------
const SEG = 14;          // points along the spine
const LEN = 17;          // distance between two points (so the fish is about 220px long)
let spine = [];          // [{x, y}], spine[0] is the head

// the fish picture (drawn in aka's style with Gemini, background cut out). It faces right.
const fishImg = new Image();
fishImg.src = "images/fish.png";

// blobScale: the fish starts tiny as it comes out of me and grows to full size
let blobScale = 1;

// head goes to (x, y); every other point is pulled along behind the one in front
function moveSpine(x, y) {
  spine[0].x = x; spine[0].y = y;
  for (let i = 1; i < SEG; i++) {
    const a = spine[i - 1], b = spine[i];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    b.x = a.x + Math.cos(ang) * LEN * blobScale;     // shorter gaps while the fish is still small
    b.y = a.y + Math.sin(ang) * LEN * blobScale;
  }
}

// a point a fraction u (0 = head, 1 = tail) of the way along the spine, and the
// direction the body faces there (pointing toward the head)
function along(u) {
  const f = u * (SEG - 1), i = Math.min(SEG - 2, Math.floor(f)), k = f - i;
  const a = spine[i], b = spine[i + 1];
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), ang: Math.atan2(a.y - b.y, a.x - b.x) };
}

// Bend the fish picture along the spine: cut it into thin strips from head to tail,
// and draw each strip at its own spot on the spine, turned the way the body faces there.
// When the spine curves, the strips fan out and the whole picture curves with it.
const STRIPS = 48;
function drawBentFish(c, dx = 0, dy = 0) {
  const iw = fishImg.width, ih = fishImg.height;
  const L = LEN * blobScale * (SEG - 1);      // length of the fish on screen (smaller while it grows)
  const dh = ih * (L / iw);                   // keep the picture's shape
  const sw = iw / STRIPS, dw = L / STRIPS;
  for (let k = 0; k < STRIPS; k++) {
    const u0 = k / STRIPS;                    // front edge of this strip
    const p = along(u0);
    const sx = iw - (k + 1) * sw;             // the picture's head is on the right
    c.save();
    c.translate(p.x + dx, p.y + dy);
    c.rotate(p.ang);
    c.drawImage(fishImg, sx, 0, sw, ih, -dw - 0.6, -dh / 2, dw + 1.2, dh);   // tiny overlap hides seams
    c.restore();
  }
}

// draw the fish: its shadow on the bottom, then the picture bent along the spine.
// look = 0 while it is still my sweater's blue, 1 once it has its own colours.
const tintCanvas = document.createElement("canvas");
const tint = tintCanvas.getContext("2d");
function drawFish(look) {
  if (!(fishImg.complete && fishImg.width > 0)) return;

  // 1. shadow on the bottom of the water: the same picture, made dark, moved and blurred
  ctx.save();
  ctx.filter = "brightness(0) blur(6px)";
  ctx.globalAlpha *= 0.22;
  drawBentFish(ctx, 12, 20);
  ctx.restore();

  // 2. the fish, drawn on a side canvas so we can colour it with my sweater's blue
  //    ("source-atop" paints only where the fish already is)
  tintCanvas.width = canvas.width; tintCanvas.height = canvas.height;
  drawBentFish(tint, 0, 0);
  if (look < 1) {
    tint.globalCompositeOperation = "source-atop";
    tint.globalAlpha = 0.85 * (1 - look);
    tint.fillStyle = "#7c97ad";
    tint.fillRect(0, 0, tintCanvas.width, tintCanvas.height);
    tint.globalAlpha = 1;
    tint.globalCompositeOperation = "source-over";
  }
  ctx.drawImage(tintCanvas, 0, 0);
}

// little sun sparkles on the water surface; each one twinkles at its own time
let glints = [];
function makeGlints(W, H) {
  glints = Array.from({ length: 70 }, () => ({
    x: Math.random() * W, y: Math.random() * H,
    speed: 1.5 + Math.random() * 2.5, phase: Math.random() * 10, size: 0.8 + Math.random() * 1.6
  }));
}
function drawGlints(t, amount) {
  for (const g of glints) {
    const tw = Math.pow(Math.max(0, Math.sin(t * g.speed + g.phase)), 12);   // mostly off, a quick flash
    if (tw < 0.02) continue;
    ctx.fillStyle = `rgba(255, 255, 255, ${tw * amount})`;
    ctx.beginPath(); ctx.arc(g.x + Math.sin(t + g.phase) * 6, g.y, g.size * (1 + tw), 0, Math.PI * 2); ctx.fill();
  }
}

// ---------- the whole animation ----------
function play() {
  if (playing) return;
  playing = true;

  // people who turn off motion in their settings go straight to page 2
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    showPage2();
    jumpToTarget();
    window.sound && sound.pop();
    window.sound && sound.fadeOut();
    return;
  }

  const sfx = window.sound;                              // the sounds (sound.js)
  sfx && sfx.splash();                                   // a hand touching the water as the room melts
  sfx && sfx.swell();                                    // the music grows stronger for the dive

  const W = canvas.width = window.innerWidth;
  const H = canvas.height = window.innerHeight;
  const leaf = sweaterOnScreen();                        // where the shape comes out of me
  const land = { x: leaf.x - 220, y: leaf.y + 160 };    // where it has swum out to
  ripples.length = 0;
  makeGlints(W, H);
  const caustics = document.getElementById("causticsNoise");

  // the spine starts as a straight leaf, pointing down-left
  const startDir = Math.atan2(land.y - leaf.y, land.x - leaf.x);   // facing where it swims out
  spine = [];
  for (let i = 0; i < SEG; i++) {
    spine.push({ x: leaf.x - Math.cos(startDir) * LEN * 0.2 * i, y: leaf.y - Math.sin(startDir) * LEN * 0.2 * i });
  }

  // the swim: a loose, wobbly loop around the screen that starts where the leaf landed
  const cx = W * 0.5, cy = H * 0.52;
  const a0 = Math.atan2(land.y - cy, land.x - cx);
  const rx = Math.max(Math.abs(land.x - cx), W * 0.28), ry = Math.max(Math.abs(land.y - cy), H * 0.26);
  function loopPoint(p) {                               // p = 0 -> 1 around the loop
    const a = a0 - p * Math.PI * 2;                     // goes the other way round (looks nicer)
    const wob = 1 + Math.sin(p * Math.PI * 6) * 0.08;   // not a perfect oval
    return { x: cx + Math.cos(a) * rx * wob, y: cy + Math.sin(a) * ry * wob };
  }
  // shift the loop so it starts exactly where the leaf landed
  const first = loopPoint(0);
  function swimPoint(p) {
    const q = loopPoint(p);
    return { x: q.x - first.x + land.x, y: q.y - first.y + land.y };
  }

  home.style.filter = "url(#liquify)";
  water.classList.add("on");
  let lastWake = 0, divePoint = null, opened = false;
  let bubbled = false;                                  // so the bubbles play only once
  const t0 = performance.now();

  function frame(now) {
    const t = (now - t0) / 1000;
    ctx.clearRect(0, 0, W, H);

    // MELT (the part you liked): stronger ripples, then it keeps gently wobbling underwater
    const m = ease(step(t, 0, 1.2));
    melt.setAttribute("scale", (m * 90 - step(t, 1.2, 2.4) * 40).toFixed(1));
    noise.setAttribute("baseFrequency", `${0.012 + Math.sin(t * 0.9) * 0.002} ${0.03 + Math.sin(t * 2.3) * 0.006}`);
    const w = ease(step(t, 0.4, 1.4));
    water.style.setProperty("--tint", (w * 0.82).toFixed(3));
    water.style.setProperty("--caustics", (w * 0.65).toFixed(3));
    // the light net slowly shifts and changes shape, like sun through moving water
    caustics.setAttribute("baseFrequency", `${0.011 + Math.sin(t * 0.7) * 0.0015} ${0.016 + Math.cos(t * 0.5) * 0.002}`);

    // EMERGE: a tiny fish swims out of my sweater and grows as it goes
    if (t >= 0.9 && !bubbled) { sfx && sfx.bubbles(7); bubbled = true; }
    if (t >= 0.9 && t < 2.6) {
      blobScale = lerp(0.2, 1, ease(step(t, 0.9, 2.2)));
      const p = ease(step(t, 0.9, 2.6));
      const target = { x: lerp(leaf.x, land.x, p), y: lerp(leaf.y, land.y, p) };
      // the same side-to-side swimming wave, so it really swims out
      const wave = Math.sin(t * 11) * 4 * blobScale;
      target.x += Math.cos(startDir + Math.PI / 2) * wave;
      target.y += Math.sin(startDir + Math.PI / 2) * wave;
      moveSpine(target.x, target.y);
    }
    if (t >= 2.6) blobScale = 1;
    // a ripple where it leaves me, and I fade into the water as the fish comes out
    if (t >= 0.9 && ripples.length === 0) addRipple(leaf.x, leaf.y, t, 1.3);
    me.style.opacity = (1 - ease(step(t, 0.9, 1.9)) * 0.7).toFixed(3);

    // SWIM: the head is steered along the loop; a small side-to-side wave makes it swim
    const s = step(t, 2.6, 5.2);
    if (t >= 2.6) {
      let target;
      if (t < 5.2) {
        const p = lerp(0.02, 1, ease(s));
        target = swimPoint(p);
        // the side-to-side swimming wave
        const ahead = swimPoint(Math.min(1, p + 0.01));
        const dir = Math.atan2(ahead.y - target.y, ahead.x - target.x);
        const wave = Math.sin(t * 11) * 5;
        target.x += Math.cos(dir + Math.PI / 2) * wave;
        target.y += Math.sin(dir + Math.PI / 2) * wave;
        if (t - lastWake > 0.35) { addRipple(spine[2].x, spine[2].y, t, 0.6); lastWake = t; }
      } else {
        // DIVE: keep going forward a bit and sink (it fades), leaving one big ripple
        if (!divePoint) {
          divePoint = { x: spine[0].x, y: spine[0].y };
          addRipple(divePoint.x, divePoint.y, t, 2);
          sfx && sfx.splash(0.6);                        // a small splash as it dives
        }
        const dir = Math.atan2(spine[0].y - spine[2].y, spine[0].x - spine[2].x);
        target = { x: spine[0].x + Math.cos(dir) * 3, y: spine[0].y + Math.sin(dir) * 3 };
      }
      moveSpine(target.x, target.y);
    }

    drawRipples(t);
    drawGlints(t, w);

    // the leaf starts as a dark shadow and becomes pale as it reaches the water
    const pale = ease(step(t, 1.4, 2.3));
    const sink = step(t, 5.2, 5.7);                     // the fish sinks away at the end
    const alpha = step(t, 0.85, 1.05) * (1 - sink);
    ctx.globalAlpha = alpha;
    drawFish(pale);
    ctx.globalAlpha = 1;

    // OPEN: page 2 opens inside a circle that grows out of the dive ripple
    const o = ease(step(t, 5.3, 6.1));
    if (divePoint && o > 0) {
      if (!opened) { openPage2Over(); opened = true; sfx && sfx.pop(); sfx && sfx.fadeOut(); }   // "here is page 2"
      const rMax = Math.hypot(W, H);
      page2.style.clipPath = `circle(${(o * rMax).toFixed(0)}px at ${divePoint.x}px ${divePoint.y}px)`;
    }

    if (t < 6.1) requestAnimationFrame(frame);
    else finish();
  }
  requestAnimationFrame(frame);
}

// page 2 sits on top of the water while the circle grows
function openPage2Over() {
  page2.classList.add("on");
  Object.assign(page2.style, { position: "fixed", inset: "0", zIndex: "45", clipPath: "circle(0px at 50% 50%)" });
}

// where on page 2 to go once it opens (set when a menu link on the room is clicked)
let goAfter = null;

function showPage2() {
  home.style.display = "none";
  pond.style.display = "none";
  page2.classList.add("on");
  window.scrollTo(0, 0);
}
// after page 2 is fully in place, glide down to the part the visitor asked for
function jumpToTarget() {
  if (!goAfter) return;
  const target = document.getElementById(goAfter);
  goAfter = null;
  if (target) setTimeout(() => target.scrollIntoView({ behavior: "smooth" }), 150);
}

function finish() {
  showPage2();
  Object.assign(page2.style, { position: "", inset: "", zIndex: "", clipPath: "" });
  water.classList.remove("on");
  water.style.setProperty("--tint", 0);
  water.style.setProperty("--caustics", 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  home.style.filter = "";
  melt.setAttribute("scale", 0);
  me.style.opacity = "";
  playing = false;
  jumpToTarget();
}

// go back to the room (no animation for now)
document.getElementById("back").addEventListener("click", () => {
  window.sound && sound.musicBack();                    // the calm room music comes back
  page2.classList.remove("on");
  home.style.display = "";
  pond.style.display = "";
});

stage.addEventListener("click", play);

// the text in the room's side panel (name, tag, menu): play the transition, then jump to that part
document.querySelectorAll(".home .go").forEach((link) => {
  link.addEventListener("click", (e) => {
    e.preventDefault();                 // don't jump yet: page 2 is still hidden
    goAfter = link.dataset.go;
    play();
  });
});
pond.addEventListener("click", play);          // clicking the pond works too
