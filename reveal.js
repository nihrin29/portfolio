// Scroll effects on page 2, and the "Copy email" button.
//
// 1. The big statement: every word starts faint and turns dark as you scroll past it,
//    so it reads like someone saying it to you.
// 2. The Boop phone: it rises and grows from small to full size as you scroll to it.
//
// Both are worked out from where things are on screen, every time you scroll.

{
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- 1. split the statement into words ----------
  // each word gets its own <span class="w">, so each one can light up on its own
  const speak = document.querySelector(".speak");
  function wrapWords(node) {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (part.trim() === "") { frag.append(part); return; }   // keep the spaces as they are
          const span = document.createElement("span");
          span.className = "w";
          span.textContent = part;
          frag.append(span);
        });
        child.replaceWith(frag);
      } else {
        wrapWords(child);              // words inside <em> get wrapped too
      }
    });
  }
  wrapWords(speak);
  const words = [...speak.querySelectorAll(".w")];

  const phone = document.getElementById("phone");
  const boop = document.getElementById("boopShow");

  function update() {
    const vh = window.innerHeight;

    // a word lights up once it has scrolled above 70% of the screen height
    words.forEach((w) => {
      w.classList.toggle("lit", reduce || w.getBoundingClientRect().top < vh * 0.7);
    });

    // the phone: 0 when its section just appears at the bottom, 1 when the section is in the middle
    const r = boop.getBoundingClientRect();
    let p = (vh - r.top) / (vh * 0.75);
    p = Math.min(1, Math.max(0, p));
    if (reduce) p = 1;
    const eased = 1 - Math.pow(1 - p, 3);                  // starts fast, settles gently
    phone.style.transform = `translateY(${(1 - eased) * 120}px) scale(${0.65 + eased * 0.35})`;
  }

  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
  // page 2 is hidden at first; check again whenever it might have just appeared
  new MutationObserver(update).observe(document.getElementById("page2"), { attributes: true });
  update();

  // ---------- 3. Copy email ----------
  // put the email address in data-email in index.html; until then the button says so
  const copyBtn = document.querySelector(".copy-email");
  copyBtn.addEventListener("click", async () => {
    const email = copyBtn.dataset.email;
    if (!email) { copyBtn.textContent = "email coming soon"; return; }
    await navigator.clipboard.writeText(email);
    copyBtn.textContent = "copied!";
    setTimeout(() => { copyBtn.textContent = "Copy email"; }, 1800);
  });
}
