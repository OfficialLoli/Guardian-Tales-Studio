(() => {
  const base = new Audio();
  let music = base;
  let section = "";
  window.sectionMusic = source => {
    if (section === source) return;
    section = source;
    music.pause();
    if (music !== base) {
      music.onerror = null;
      music.removeAttribute("src");
      music.load();
    }
    music = source ? new Audio(source) : base;
    music.loop = true;
    music.volume = .18;
    if (source) music.onerror = () => window.sectionMusic("");
    start();
  };
  music.loop = true;
  music.volume = 0.18;
  music.preload = "auto";
  const toggle = document.getElementById("sound");
  let enabled=true,blocked=false;
  try {enabled=localStorage.getItem("gt.bg")!=="off"} catch {}
  function sync(){
    const active=enabled&&!blocked;
    toggle.setAttribute("aria-pressed",String(active));
    toggle.title=active?"Выключить музыку":"Включить музыку";
    toggle.setAttribute("aria-label",toggle.title);
  }
  async function start(){
    if(!music.src||!enabled||!music.paused)return;
    const current=music;
    try{await current.play();if(current===music)blocked=false}
    catch(err){if(current===music&&err.name!=="AbortError")blocked=true}
    sync();
  }
  toggle.onclick=e=>{
    e.stopPropagation();
    enabled=blocked||!enabled;blocked=false;
    try{localStorage.setItem("gt.bg",enabled?"on":"off")}catch{}
    if(enabled)start();else music.pause();
    sync();
  };
  sync();
  window.musicRequest.then(data=>{
    base.src=data?URL.createObjectURL(data):"media/music.ogg";
    delete window.musicRequest;
    start();
  });
  for(const event of ["click","keydown"])
    document.addEventListener(event,e=>{if(!toggle.contains(e.target))start()},true);
  // Only elements in the top modal can receive clicks while showModal is active.
  const rotate = document.createElement("button");
  rotate.id="rotate-view";
  rotate.title="Повернуть экран";
  rotate.setAttribute("aria-label",rotate.title);
  rotate.innerHTML='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="4" width="10" height="16" rx="2" transform="rotate(-40 12 12)"/><path d="M3 8V3h5M21 16v5h-5"/></svg>';
  rotate.onclick=()=>parent.studioOrientation?.rotate();
  const align=()=>{
    if(!toggle.offsetWidth)return;
    const r=toggle.getBoundingClientRect();
    rotate.style.top=r.top+"px";
    rotate.style.left=(r.left>innerWidth/2?r.left-rotate.offsetWidth-16:r.right+16)+"px";
  };
  toggle.after(rotate);
  new ResizeObserver(align).observe(toggle);
  new MutationObserver(align).observe(document.getElementById("app"),{attributes:true});
  new MutationObserver(align).observe(document.getElementById("loading"),{attributes:true,attributeFilter:["hidden"]});
  addEventListener("resize",()=>requestAnimationFrame(align));
  const open=[];
  const observer=new MutationObserver(records=>{
    for(const {target,attributeName} of records){
      if(attributeName!=="open" || target.tagName!=="DIALOG")continue;
      const i=open.indexOf(target);
      if(i>=0)open.splice(i,1);
      if(target.open)open.push(target);
    }
    const host=open.at(-1)||document.body;
    if(toggle.parentNode!==host)host.append(toggle,rotate);
    align();
  });
  observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:["open"]});
  window.mixVoice = (voice) => {
    for (const name of ["playing", "pause", "ended", "error"])
      voice.addEventListener(name,()=>music.volume=voice.paused||voice.ended||voice.error?.code ? .18 : .045);
  };
  const dialog = document.querySelector("#guide"), video = dialog.querySelector("video");
  dialog.onclose=()=>video.pause();
  window.showGuide=()=>{
    dialog.showModal();dialog.querySelector("section").scrollTop=0;
    if(!video.src)video.src="media/chainSKill_KR.webm";
    video.currentTime=0;video.play().catch(()=>{});
  };
})();
