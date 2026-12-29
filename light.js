// light.js: sunlight coming in through a window, with a leafy plant outside moving in the breeze.
//
// How it works:
// 1. The window is a grid of panes (3 across, 2 down). Each pane lets light through;
//    the wooden frame between the panes blocks it, so you see the frame as dark lines.
//    The sun comes in at an angle, so the panes are slanted.
// 2. The leaves outside are drawn in black inside an SVG <mask>.
//    Black in a mask means "no light here", so each leaf throws a leaf-shaped shadow.
// 3. style.css softens the edges a little and makes every twig sway on its own.

const holder = document.getElementById("windowLight");

// ---------- the window ----------
const win = {
  x: 330, y: -40,        // top-left corner of the window light
  cols: 3, rows: 2,
  paneW: 190, paneH: 240,
  frame: 22,             // thickness of the wooden bars between panes
  lean: 0.45             // how slanted the light is (0 = straight down)
};

function windowPanes() {
  let out = "";
  for (let r = 0; r < win.rows; r++) {
    for (let c = 0; c < win.cols; c++) {
      const top = win.y + r * (win.paneH + win.frame);
      const bottom = top + win.paneH;
      // the further down, the more to the right (because the light is slanted)
      const left = win.x + c * (win.paneW + win.frame);
      const tl = left + top * win.lean, tr = tl + win.paneW;
      const bl = left + bottom * win.lean, br = bl + win.paneW;
      out += `<polygon points="${tl},${top} ${tr},${top} ${br},${bottom} ${bl},${bottom}" />`;
    }
  }
  return out;
}

// ---------- the leaves ----------
// one leaf: an almond shape with a pointed tip, on a tiny stalk
function leaf(x, y, angle, size) {
  const s = size;
  // data-base = where the leaf sits; the wind code below adds a small flutter on top of it
  return `<g class="leaf" data-base="translate(${x} ${y}) rotate(${angle})"
             transform="translate(${x} ${y}) rotate(${angle})">
      <line x1="0" y1="0" x2="${s * 0.25}" y2="0" stroke="black" stroke-width="3" />
      <path d="M${s * 0.2},0 C${s * 0.45},${-s * 0.34} ${s * 0.9},${-s * 0.3} ${s * 1.2},0
               C${s * 0.9},${s * 0.3} ${s * 0.45},${s * 0.34} ${s * 0.2},0 Z" />
    </g>`;
}

// one twig: a thin curved stem with leaves coming off both sides
function twig(x, y, angle, length, leafSize) {
  const rad = angle * Math.PI / 180;
  const ex = x + Math.cos(rad) * length, ey = y + Math.sin(rad) * length;
  // the stem itself
  let out = `<path d="M${x},${y} Q${(x + ex) / 2 + 30},${(y + ey) / 2 - 20} ${ex},${ey}"
                fill="none" stroke="black" stroke-width="5" stroke-linecap="round" />`;
  const count = 7;
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    const px = x + (ex - x) * t, py = y + (ey - y) * t;
    const side = i % 2 === 0 ? 1 : -1;                  // left, right, left, right...
    const size = leafSize * (1 - t * 0.35);
    out += leaf(px, py, angle + side * (40 + Math.random() * 20), size);
  }
  out += leaf(ex, ey, angle, leafSize * 0.75);          // one leaf at the tip
  return out;
}

// Each twig is its own group, so the wind can move each one separately.
const twigs = [
  { x: 1100, y: -40, angle: 150, len: 520, size: 82 },
  { x: 1150, y: 150, angle: 175, len: 420, size: 72 },
  { x: 950,  y: -70, angle: 118, len: 320, size: 66 },
  { x: 300,  y: -60, angle: 40,  len: 430, size: 74 },
  { x: 280,  y: 130, angle: 8,   len: 340, size: 62 },
];

const leafGroups = twigs.map((t, i) =>
  `<g class="twig">
     ${twig(t.x, t.y, t.angle, t.len, t.size)}
   </g>`).join("");

holder.innerHTML = `
  <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMin slice">
    <defs>
      <mask id="sunMask">
        <g fill="white">${windowPanes()}</g>
        <g fill="black">${leafGroups}</g>
      </mask>
    </defs>
    <!-- the light itself: warm cream, only visible where the mask is white -->
    <rect width="1440" height="900" fill="#fffbf2" mask="url(#sunMask)" />
  </svg>`;


// ---------- the wind ----------
// A CSS animation repeats the exact same loop, which looks fake.
// Real wind is never the same twice: it is calm, then a gust comes, then it dies down.
// So every frame we work out the wind strength by adding a few slow sine waves with
// "odd" speeds. Because the speeds don't line up, the pattern (almost) never repeats.
function wind(t) {
  const w = Math.sin(t * 0.21) + Math.sin(t * 0.53 + 1.3) * 0.6 + Math.sin(t * 0.087 + 4) * 0.8;
  return 0.35 + Math.max(0, w) / 2.4;   // never fully still: 0.35 = light breeze, about 1.35 = strong gust
}

const twigEls = holder.querySelectorAll(".twig");
const letter = document.getElementById("letter");
const leafEls = [...holder.querySelectorAll(".leaf")];
// every leaf gets its own random speed and starting point, so they don't flutter together
const leafRnd = leafEls.map(() => ({ speed: 2 + Math.random() * 3, phase: Math.random() * 10 }));

function animate(ms) {
  const t = ms / 1000;                  // time in seconds
  const gust = wind(t);

  twigs.forEach((tw, i) => {
    // the gust bends every twig the same way (wind has a direction) ...
    // ... plus each twig's own small, slow wobble
    const bend = gust * 11 + Math.sin(t * (0.9 + i * 0.23) + i * 2) * (3 + gust * 3);
    const sideways = gust * 26;
    // rotate around the point where the twig enters the picture
    twigEls[i].setAttribute("transform", `translate(${sideways} ${gust * 6}) rotate(${bend} ${tw.x} ${tw.y})`);
  });

  // single leaves flutter: barely when it is calm, a lot in a gust
  leafEls.forEach((el, i) => {
    const r = leafRnd[i];
    const flutter = Math.sin(t * r.speed + r.phase) * (6 + gust * 18);
    el.setAttribute("transform", `${el.dataset.base} rotate(${flutter})`);
  });

  // the letter is taped at the top, so the same wind only lifts its bottom edge
  // off the wall a little (rotateX tips it toward us); it barely turns
  const lift = gust * 9 + Math.sin(t * 1.9) * (1 + gust * 2.5);
  const swing = -1.8 + Math.sin(t * 0.8) * 0.2;
  letter.style.transform = `perspective(700px) rotate(${swing}deg) rotateX(${lift}deg)`;
  letter.style.setProperty("--lift", lift.toFixed(2));

  requestAnimationFrame(animate);
}

// people who turn off motion in their settings get still leaves
if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  requestAnimationFrame(animate);
}
