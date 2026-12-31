// The rescuer's puppy.
// A puppy sleeps in a dog house in the corner of the "the rescuer" panel.
// Hover over the house (or tap it on a phone): the puppy lifts its sleepy head,
// looks left, looks right, licks its paw once, and goes back to sleep.
//
// It is 8 drawings stacked on top of each other. Showing one and fading out the
// new one in on top (CSS transition on opacity) makes the change from drawing to drawing soft.

{
  const panel = document.querySelector(".sp-teal");
  const house = document.getElementById("dogHouse");
  const frames = [...house.querySelectorAll("img")];

  // [which drawing (1-8), how long to show it in milliseconds]
  const story = [
    [2, 110],                          // sleepy head lifts
    [3, 230], [4, 230],                // looks left, looks right
    [5, 110], [6, 200],                // one lick
    [7, 120],                          // head going down
    [8, 110], [1, 0],                  // asleep again
  ];
  let busy = false;

  // the new drawing fades in ON TOP while the old one stays fully visible underneath,
  // so the house never goes see-through (which looked like a light blinking)
  let current = frames[0];
  function show(n) {
    const next = frames[n - 1];
    if (next === current) return;
    frames.forEach((f) => f.classList.remove("under"));
    current.classList.add("under");
    current.classList.remove("on");
    next.classList.add("on");
    const old = current;
    // take the old one away only once the new one has fully faded in
    const done = () => { if (!old.classList.contains("on")) old.classList.remove("under"); };
    next.addEventListener("transitionend", done, { once: true });
    setTimeout(done, 400);                       // just in case the fade event never comes
    current = next;
  }

  function heart() {
    const el = document.createElement("span");
    el.className = "pup-heart"; el.textContent = "♥";
    el.style.left = house.offsetLeft + house.offsetWidth * 0.45 + "px";
    el.style.top = house.offsetTop - 10 + "px";
    panel.append(el);
    setTimeout(() => el.remove(), 1300);
  }

  function wake() {
    if (busy) return;
    busy = true;
    let i = 0;
    (function next() {
      if (i === story.length) { busy = false; heart(); window.sound && sound.chime(); return; }
      const [n, ms] = story[i++];
      show(n);
      setTimeout(next, ms);
    })();
  }

  // the puppy wakes when the mouse comes onto the whole "rescuer" panel, not only the dog house
  panel.addEventListener("mouseenter", wake);
  panel.addEventListener("click", wake);      // phones have no hover, so a tap on the panel works too
}
