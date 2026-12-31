// Sounds for the portfolio, all made in the browser with the Web Audio API
// (no sound files: every sound is built from simple, soft tones).
//
//   music()  soft, slow background music for the calm room
//   splash() water being touched, when the room melts
//   bubbles() little bubbles as the fish comes out of me
//   pop()    a gentle pop when page 2 opens
//
// Browsers don't allow sound until the visitor clicks or taps something,
// so the music starts on the first click/tap/key (or right away where the browser allows it). A small button turns all sound on/off.

window.sound = (() => {
  let ac = null;            // the audio "engine" (made on the first click)
  let master = null;        // one volume knob for everything (used by the on/off button)
  let musicBus = null;      // a second knob only for the music, so it can swell and fade on its own
  let on = localStorage.getItem("sound") !== "off";   // remember the visitor's choice
  let musicStarted = false;

  function start() {
    if (!ac) {
      ac = new AudioContext();
      master = ac.createGain();
      master.gain.value = on ? 1 : 0;
      master.connect(ac.destination);
      musicBus = ac.createGain();
      musicBus.connect(master);
    }
    if (ac.state === "suspended") ac.resume();
  }

  // a volume envelope: quiet -> peak -> quiet again over a short time
  function envelope(gainNode, t, peak, attack, release) {
    gainNode.gain.setValueAtTime(0.0001, t);
    gainNode.gain.exponentialRampToValueAtTime(peak, t + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
  }

  // ---------- background music ----------
  // slow, soft chords (a warm "pad") and now and then a quiet music-box note on top
  const chords = [
    [261.6, 329.6, 392.0, 493.9],   // C major 7
    [220.0, 261.6, 329.6, 392.0],   // A minor 7
    [174.6, 220.0, 261.6, 329.6],   // F major 7
    [196.0, 246.9, 293.7, 392.0],   // G
  ];
  const bell = [523.3, 587.3, 659.3, 784.0, 880.0];   // notes for the music box (a calm scale)

  function padChord(notes, t, length) {
    const filter = ac.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 600;   // takes away any sharp or fizzy edge
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.035, t + 2.5);           // fades in slowly...
    g.gain.linearRampToValueAtTime(0.0001, t + length + 2);   // ...and out slowly
    filter.connect(g); g.connect(musicBus);
    notes.forEach((f) => {
      [-4, 4].forEach((detune) => {                            // two slightly different copies = warmer
        const o = ac.createOscillator();
        o.type = "sine"; o.frequency.value = f / 2; o.detune.value = detune;   // pure, smooth tones
        o.connect(filter);
        o.start(t); o.stop(t + length + 2.2);
      });
    });
  }

  function bellNote(t) {
    const o = ac.createOscillator();
    o.type = "sine"; o.frequency.value = bell[Math.floor(Math.random() * bell.length)];
    const g = ac.createGain();
    envelope(g, t, 0.025, 0.01, 2.2);
    o.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + 2.4);
  }

  function music() {
    if (musicStarted) return;
    musicStarted = true;
    const LEN = 8;                                   // each chord lasts 8 seconds
    let i = 0, next = ac.currentTime + 0.2;
    // every second, plan the sounds that are coming up soon
    setInterval(() => {
      while (next < ac.currentTime + 2) {
        padChord(chords[i % chords.length], next, LEN);
        for (let k = 0; k < 3; k++) if (Math.random() < 0.6) bellNote(next + 1 + k * 2.3 + Math.random());
        next += LEN; i++;
      }
    }, 1000);
  }

  // ---------- music getting stronger, then fading ----------
  // swell: when the room is clicked, the music grows louder for the dive
  function swell() {
    if (!ac) return;
    const t = ac.currentTime;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setValueAtTime(musicBus.gain.value, t);
    musicBus.gain.linearRampToValueAtTime(2.6, t + 2);
  }
  // fadeOut: on page 2 the music slowly goes quiet
  function fadeOut() {
    if (!ac) return;
    const t = ac.currentTime;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setValueAtTime(musicBus.gain.value, t);
    musicBus.gain.linearRampToValueAtTime(0.0001, t + 2.5);
  }
  // musicBack: back in the room, the calm music comes back
  function musicBack() {
    if (!ac) return;
    const t = ac.currentTime;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setValueAtTime(musicBus.gain.value, t);
    musicBus.gain.linearRampToValueAtTime(1, t + 2);
  }

  // ---------- water sounds ----------
  // a soft "plunk" into water: a round tone that drops in pitch, like a drop falling in.
  // (No noise here: noise sounded like a harsh "dhish".)
  function splash(size = 1) {
    if (!ac) return;
    const t = ac.currentTime;
    const o = ac.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(140, t + 0.25);
    const g = ac.createGain();
    envelope(g, t, 0.18 * size, 0.008, 0.35);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.4);
    bubbles(4, 0.12);
  }

  // one bubble is a short tone that quickly slides up ("bloop")
  function bubbles(count = 6, delay = 0) {
    if (!ac) return;
    for (let k = 0; k < count; k++) {
      const t = ac.currentTime + delay + k * 0.09 + Math.random() * 0.12;
      const o = ac.createOscillator();
      o.type = "sine";
      const f = 300 + Math.random() * 400;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 2.2, t + 0.08);
      const g = ac.createGain();
      envelope(g, t, 0.06, 0.005, 0.09);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + 0.12);
    }
  }

  // ---------- page 2 ----------
  // chime: two soft, quiet music-box notes, rising a little (used when the puppy settles back to sleep).
  // Gentler than pop(): lower volume, slow fade, notes that fit the background music.
  function chime() {
    if (!ac) return;
    const t = ac.currentTime;
    [[659.3, 0], [784.0, 0.14]].forEach(([f, delay]) => {   // E5 then G5
      const o = ac.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      const g = ac.createGain();
      envelope(g, t + delay, 0.035, 0.02, 0.9);
      o.connect(g); g.connect(master);
      o.start(t + delay); o.stop(t + delay + 1);
    });
  }

  function pop() {
    if (!ac) return;
    const t = ac.currentTime;
    [[660, 0.09], [990, 0.04]].forEach(([f, vol]) => {    // a tone plus a softer higher one
      const o = ac.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(f * 0.7, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
      const g = ac.createGain();
      envelope(g, t, vol, 0.01, 0.35);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + 0.4);
    });
  }

  // ---------- the on/off button ----------
  const btn = document.getElementById("soundBtn");
  function showButton() {
    // until the browser actually lets sound play, say so honestly instead of "sound on"
    const playing = ac && ac.state === "running";
    btn.textContent = !on ? "♪ sound off" : playing ? "♪ sound on" : "♪ tap for sound";
    btn.setAttribute("aria-pressed", on);
  }
  btn.addEventListener("click", (e) => {
    e.stopPropagation();                  // don't let this click start the room transition
    start();
    on = !on;
    localStorage.setItem("sound", on ? "on" : "off");
    master.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, 0.2);   // fade, don't cut
    if (on) music();
    showButton();
  });
  showButton();

  // try to start the music as soon as the page opens. Some browsers allow this
  // (for example if you have visited before); most wait for the first click, tap or key.
  function wake() { start(); if (on && ac.state === "running") music(); }
  try {
    start();
    if (ac.state === "running") { if (on) music(); showButton(); }
    else ac.resume().then(() => { if (on && ac.state === "running") music(); showButton(); }).catch(() => {});
  } catch (e) {}
  ["pointerdown", "keydown", "touchend"].forEach((ev) =>
    addEventListener(ev, () => { start(); ac.resume().then(() => { if (on) music(); showButton(); }); }, { once: true }));

  return { splash, bubbles, pop, chime, swell, fadeOut, musicBack };
})();
