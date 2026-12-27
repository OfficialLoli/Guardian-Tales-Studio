// Внутреннее окно сохраняет состояние и пересчитывает медиазапросы при повороте.
if (window === window.top || window.name !== "studio-display") {
  const frame = document.createElement("iframe");
  frame.name = "studio-display";
  frame.title = document.title;
  frame.src = location.href;
  frame.allow = "autoplay; fullscreen";
  let manual = false, lore = false;
  function fit() {
    const turn = lore ? innerWidth < innerHeight : manual;
    frame.classList.toggle("turned", turn);
    frame.contentDocument?.documentElement?.toggleAttribute("data-lore-lock",lore);
    frame.width = turn ? innerHeight : innerWidth;
    frame.height = turn ? innerWidth : innerHeight;
  }
  window.studioOrientation = {
    rotate() { if (!lore) manual = !manual; fit(); },
    lock(value) { lore = value; fit(); }
  };
  window.addEventListener("resize", fit);
  fit();
  const show = () => document.body.replaceChildren(frame);
  // Только опубликованная сборка. Сбой регистрации не должен мешать входу.
  function startPublished() {
    const sw = navigator.serviceWorker;
    const ready = sw.register("./sw.js", {updateViaCache:"none"})
      .then(() => sw.ready);
    if (sw.controller) {
      ready.catch(() => {});
      show();
    } else {
      Promise.race([ready, new Promise(resolve => setTimeout(resolve, 1800))])
        .then(show, show);
    }
  }
  try {
    if (document.currentScript?.hasAttribute("data-cache") && "serviceWorker" in navigator)
      startPublished();
    else show();
  } catch { show(); }
} else {
// Запускаем загрузку музыки до остальных ресурсов.
window.musicRequest = fetch("media/music.ogg", { priority: "high" })
  .then(response => response.ok ? response.blob() : null)
  .catch(() => null);

for (const name of ["style", "catalog", "loading", "lore"]) {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "css/" + name + ".css";
  document.head.append(link);
}

// Загружаем файлы параллельно, выполняем в указанном порядке.
for (const name of ["interface", "media", "news", "files", "library", "lore-map", "lore", "app"]) {
  const script = document.createElement("script");
  script.async = false;
  script.src = "js/" + name + ".js";
  document.body.append(script);
}

}
