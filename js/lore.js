function createLore({app, header, esc, render}) {
  let book, page = 0, card, movie, group = 0, selected = 0, mode = "normal";
  let stopComic;
  let world, listTop = 0;
  const path = file => "lore/" + file;
  const image = (file, cls = "") => file
    ? `<img class="${cls}" src="${esc(path(file))}" alt="">` : "";
  const lock = '<span class="lr-lock" role="img" aria-label="Закрыто"></span>';
  const locked = item => item.locked || !(item.maps || item.video || item.groups?.length || item.entries?.length);
  function button(action, label, cls = "", attrs = "") {
    return `<button type="button" class="${cls}" data-lore="${action}" ${attrs}>${label}</button>`;
  }
  function tabs(items, active, action) {
    return '<nav class="lr-tabs">' + items.map((item, i) =>
      button(action + ":" + i, esc(item.title), "", `aria-pressed="${i === active}"`)
    ).join("") + '</nav>';
  }
  function arrow(step) {
    return button("step:" + step, "<i></i>", "lr-arrow", 'aria-label="' +
      (step === 1 ? "Далее" : "Назад по разделам") + '"');
  }
  function contents() {
    const section = book.pages[page];
    return header(book.title) + `<section class="lr-book">
      ${tabs(book.pages, page, "page")}
      <div class="lr-cards ${section.layout === "tall" ? "lr-tall" : ""}">
      ${section.cards.map((item,i) => button("open:" + i,
        image(item.cover) + '<strong>' + esc(item.title) + '</strong>' +
        (locked(item) ? lock : ""), "lr-card", locked(item) ? "disabled" : "")).join("")}
      </div>${arrow(-1)}${arrow(1)}</section>`;
  }
  const seasons = () => book.pages[page].cards.filter(c => c.kind === "season" && !locked(c));
  function modeKeys() {
    return Object.keys(book.modes).filter(key => card.entries.some(e => e.modes.includes(key)));
  }
  function entries() {
    return card.groups ? card.groups[group].entries : card.entries.filter(e => e.modes.includes(mode));
  }
  function chapters() {
    const keys = modeKeys();
    return header("Карта мира") + `<section class="lr-stage lr-map" data-mode="${esc(mode)}">
      ${image(card.background,"lr-cover")}${image(card.sprite,"lr-knight")}
      <div class="lr-panel">
        <div class="lr-heading">${arrow(-1)}<b>${esc(card.heading || card.title)}</b>${arrow(1)}</div>
        ${tabs(keys.map(k => ({ title:book.modes[k] })), keys.indexOf(mode), "mode")}
        <div class="lr-list">${entries().map((e,i) => button("play:" + i,
          image(e.cover) + '<span><small>' + esc(e.label) + '</small>' + esc(e.title) + '</span>' +
          (locked(e) ? lock : ""), "lr-world", locked(e) ? "disabled" : "")).join("")}</div>
      </div></section>`;
  }
  function stories() {
    const rows = entries(), entry = rows[selected];
    return header(card.title) + `<section data-story="${esc(card.id || "")}" class="lr-stage lr-stories ${card.layout==="list"?"lr-plain":""}">
      ${card.layout==="list"?"":image(entry?.cover || card.cover,"lr-cover")}
      <div class="lr-panel">
        ${tabs(card.groups, group, "group")}
        <div class="lr-list">${rows.map((e,i) => button("select:" + i,
          image(e.icon, "lr-icon") + '<span>' + (e.label ? '<small>'+esc(e.label)+'</small>' : '') + esc(e.title) + '</span>' +
          (locked(e) ? lock : ""), "lr-row", `aria-pressed="${i === selected}"`)).join("")}</div>
        <footer>${entry ? button("play:" + selected,(locked(entry) ? lock : "") + "Вход",
          "lr-enter",locked(entry) ? "disabled" : "") : "Нет историй"}</footer>
      </div></section>`;
  }
  function view() {
    if (world) return header("Карта мира") +
      loreMapView(world.maps[mode],world,esc,book.modes[mode]);
    if (movie?.timeline) return header("") + `<section class="lr-video lr-comic">
      <video playsinline disablepictureinpicture disableremoteplayback
        aria-label="${esc(movie.title)}"></video>
      <div class="lr-comic-subtitle"></div>
      <button type="button" class="lr-retry" hidden>Воспроизвести</button>
    </section>`;
    if (movie) return header("") +
      `<section class="lr-video"><video disablepictureinpicture disableremoteplayback tabindex="-1" autoplay muted playsinline loop poster="${esc(path(movie.cover))}" src="${esc(path(movie.video))}"></video></section>`;
    if (!card) return contents();
    return card.kind === "season" ? chapters() : stories();
  }
  function open(item) {
    if (locked(item)) return;
    if (item.maps) {
      listTop = app.querySelector(".lr-list").scrollTop;
      world = item;
      return;
    }
    listTop = 0;
    if (item.video) { movie = item; return; }
    card = item;
    group = selected = 0;
    if (card.kind === "season" && !modeKeys().includes(mode)) mode = modeKeys()[0];
  }
  app.addEventListener("click", event => {
    const btn = event.target.closest("[data-lore]");
    if (!btn || btn.disabled) return;
    const [action, raw] = btn.dataset.lore.split(":");
    const i = Number(raw);
    switch(action) {
      case "page": page = i; break;
      case "step": {
        if (card) {
          const list = seasons();
          open(list[(list.indexOf(card) + i + list.length) % list.length]);
        } else page = (page + i + book.pages.length) % book.pages.length;
        break;
      }
      case "open": open(book.pages[page].cards[i]); break;
      case "mode": listTop=0; mode = modeKeys()[i]; break;
      case "group": group = i; selected = 0; break;
      case "play": open(entries()[i]); break;
      case "select": {
        const panel = btn.closest(".lr-stories");
        selected = i;
        const entry = entries()[i];
        const cover=panel.querySelector(".lr-cover"); if(cover) cover.src = path(entry.cover || card.cover);
        panel.querySelectorAll(".lr-row").forEach(row => row.setAttribute("aria-pressed", row === btn));
        const enter = panel.querySelector(".lr-enter");
        enter.disabled = locked(entry);
        enter.innerHTML = (enter.disabled ? lock : "") + "Вход";
        enter.dataset.lore = "play:" + i;
        return;
      }
    }
    render();
    app.scrollTop = 0;
  });
  return {
    view,
    async load(progress) {
      if(book)return;
      // Pages publishes the JSON together. Local editing still reads individual files.
      let documents;
      if(document.querySelector("script[data-cache]")){
        try{
          const res=await fetch(path("book-index.json"));
          if(res.ok)documents=await res.json();
        }catch{ /* Старые сборки могут содержать только исходные файлы. */ }
      }
      async function read(file){
        if(documents && Object.hasOwn(documents,file))
          return expand(structuredClone(documents[file]));
        const res=await fetch(path(file));
        if(!res.ok)throw Error(file+" ("+res.status+")");
        return expand(await res.json());
      }
      async function expand(value){
        if(!value || typeof value!=="object")return value;
        if(value.file)return read(value.file);
        await Promise.all(Object.keys(value).map(async key=>{
          if(key==="maps"){
            const maps=value.maps;
            await Promise.all(Object.keys(maps).map(async mode=>maps[mode]=await read(maps[mode])));
          } else value[key]=await expand(value[key]);
        }));
        return value;
      }
      // Only the active view creates images. Do not decode all worlds on entry.
      book=await read("book.json");
      progress(1,1);
    },
    reset() {
      stopComic?.(); stopComic=null;
      page = listTop = 0;
      mode = "normal";
      card = movie = world = null;
    },
    music() {
      if(movie?.timeline) return null; // Приостановить фоновую музыку
      const file=(movie || world || card || book.pages[page]).music;
      return file ? path(file) : "";
    },
    mount() {
      if(world)attachLoreMap(app.querySelector(".lr-local"),world.maps[mode],world,book.modes[mode],esc);
      const list=app.querySelector(".lr-map .lr-list");
      if(list){list.scrollTop=listTop;floatKnight(app.querySelector(".lr-knight"))}
      stopComic?.(); stopComic=null;
      if(movie?.timeline) stopComic=playComic(app.querySelector(".lr-comic"),movie.timeline,path(movie.video));
      if(movie)app.querySelector(".lr-video").oncontextmenu=e=>e.preventDefault();
    },
    back() {
      stopComic?.(); stopComic=null;
      if (world) world = null;
      else if (movie) movie = null;
      else if (card) {card = null; mode = "normal";}
      else return "home";
      return "lore";
    }
  };
}

// Координаты в системе окна книги, независимо от поворота телефона.
function floatKnight(sprite) {
  // The world list is a moving scene on every supported viewport.  Previously
  // the desktop browser could report `prefers-reduced-motion` and skip the
  // scene entirely, leaving the knight frozen while the phone kept moving it.
  if (!sprite) return;
  const panel=sprite.parentNode.querySelector(".lr-panel");
  if (!panel) return;
  let x=310,y=210,last=0,dx=1,dy=Math.random()<.5?-1:1;
  let angle=.45+Math.random()*.55;
  const bounds=()=>({
    right:Math.max(150,panel.offsetLeft-126),
    bottom:Math.max(120,panel.parentNode.clientHeight-130)
  });
  function tick(time){
    if (!sprite.isConnected) return;
    const dt=Math.min(.06,(time-last)/1000);
    last=time;
    const {right,bottom}=bounds();
    x+=dx*dt*62*Math.cos(angle);
    y+=dy*dt*62*Math.sin(angle);
    if(x<12||x>right){dx*=-1;x=Math.max(12,Math.min(x,right));angle=.4+Math.random()*.7}
    if(y<55||y>bottom){dy*=-1;y=Math.max(55,Math.min(y,bottom));angle=.4+Math.random()*.7}
    sprite.style.transform='translate3d('+x+'px,'+(y+5*Math.sin(time/650))+'px,0) rotate('+12*Math.sin(time/2600)+'deg)';
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// Звук уже встроен в MP4. Субтитры следуют за временем плеера.
function playComic(panel, timeline, original) {
  const video=panel.querySelector("video"), caption=panel.querySelector(".lr-comic-subtitle");
  const sound=document.getElementById("sound"), retry=panel.querySelector(".lr-retry");
  const controller=new AbortController(), {signal}=controller;
  const hevc=original.endsWith(".h265.mp4");
  const fallback=hevc ? original.replace(/\.h265\.mp4$/, ".h264.mp4") : null;
  const supportsHEVC=hevc && (video.canPlayType('video/mp4; codecs="hvc1.1.6.L123.90"') ||
    video.canPlayType('video/mp4; codecs="hvc1"'));
  const sources=!hevc ? [original] : supportsHEVC ? [original,fallback] : [fallback,original];
  let frame, index=0, generation=0, position=0, failed=false;
  function syncSound() {
    video.muted=sound.getAttribute("aria-pressed")!=="true";
  }
  video.volume=Number.isFinite(timeline.volume)?Math.max(0,Math.min(1,timeline.volume)):1;
  sound.addEventListener("click",syncSound,{signal});

  function updateCaption() {
    const t=video.currentTime;
    const line=timeline.subtitles?.find(c=>c.start<=t && t<c.end)?.text || "";
    if(caption.textContent!==line)caption.textContent=line;
  }
  function tick() {
    updateCaption();
    frame=requestAnimationFrame(tick);
  }
  function stop() {
    cancelAnimationFrame(frame);
  }
  function play() {
    if(failed || signal.aborted || document.hidden)return;
    const attempt=generation;
    syncSound();
    video.play().catch(error=>{
      if(signal.aborted || attempt!==generation || error.name==="AbortError")return;
      // A blocked autoplay needs a tap, not a codec change.
      if(error.name==="NotAllowedError"){
        retry.textContent="Воспроизвести";
        retry.hidden=false;
      } else if(!video.error) unavailable();
    });
  }
  function loadSource() {
    generation++;
    retry.hidden=true;
    video.src=sources[index];
    play();
  }
  function unavailable() {
    if(signal.aborted || failed)return;
    stop();
    position=Math.max(position,video.currentTime || 0);
    if(index+1<sources.length) {
      index++;
      loadSource();
      return;
    }
    failed=true;
    generation++;
    video.pause();
    caption.textContent="";
    retry.textContent=hevc ? "Не удалось открыть H.265 и H.264. Проверить ещё раз" :
      "Видео недоступно. Повторить загрузку";
    retry.hidden=false;
  }
  video.addEventListener("loadedmetadata",()=>{
    if(position>0 && position<video.duration)video.currentTime=position;
    position=0;
  },{signal});
  video.addEventListener("loadeddata",()=>{
    // Some browsers decode only the AAC track of an unsupported MP4.
    if(!video.videoWidth && video.readyState>=2)unavailable();
  },{signal});
  video.addEventListener("playing",()=>{
    stop();
    retry.hidden=true;
    tick();
  },{signal});
  for(const name of ["pause","waiting"])video.addEventListener(name,stop,{signal});
  for(const name of ["seeked","timeupdate"])video.addEventListener(name,updateCaption,{signal});
  video.onended=()=>panel.parentElement?.querySelector('.top [data-action="back"]')?.click();
  video.onerror=unavailable;
  retry.onclick=()=>{
    if(!failed)return play();
    failed=false;
    index=0;
    loadSource();
  };
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden)video.pause();else play();
  },{signal});
  loadSource();
  return ()=>{
    controller.abort();
    stop();
    video.onended=video.onerror=retry.onclick=null;
    video.pause();
    video.removeAttribute("src");
    video.load();
  };
}
