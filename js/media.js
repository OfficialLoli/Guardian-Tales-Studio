(() => {
  const music = new Audio("media/music.ogg");
  music.loop = true;
  music.volume = 0.18;
  const toggle = document.getElementById("sound");
  let enabled = true;
  try {
    enabled = localStorage.getItem("gt.bg") !== "off";
  } catch {}
  function sync() {
    toggle.setAttribute("aria-pressed", String(enabled));
    toggle.title = enabled ? "Выключить музыку" : "Включить музыку";
    toggle.setAttribute("aria-label", toggle.title);
  }
  function start() {
    if (enabled && music.paused) music.play().catch(() => {});
  }
  sync();
  start();
  document.addEventListener("keydown", start);
  document.addEventListener(
    "click",
    (e) => {
      if (!toggle.contains(e.target)) start();
    },
    true,
  );
  toggle.onclick = () => {
    enabled = !enabled;
    sync();
    try {
      localStorage.setItem("gt.bg", enabled ? "on" : "off");
    } catch {}
    if (enabled) start();
    else music.pause();
  };
  window.mixVoice = (voice) => {
    for (const name of ["playing", "pause", "ended", "error"])
      voice.addEventListener(
        name,
        () =>
          (music.volume =
            voice.paused || voice.ended || voice.error ? 0.18 : 0.045),
      );
  };
  const dialog = document.querySelector("#guide"),
    video = dialog.querySelector("video");
  dialog.onclose = () => {
    video.pause();
  };
  window.showGuide = () => {
    dialog.showModal();
    dialog.querySelector("section").scrollTop = 0;
    if (!video.src) video.src="media/chainSKill_KR.webm";
    video.currentTime = 0;
    video.play().catch(() => {});
  };
})();
