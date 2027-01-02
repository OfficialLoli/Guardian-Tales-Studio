(() => {
  const base = new Audio();
  let music = base;
  let section = "";
  const inComic = () => section === null;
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
    if(inComic()) blocked=false;
    sync();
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
    toggle.title=(active?"Выключить ":"Включить ")+(inComic()?"звук":"музыку");
    toggle.setAttribute("aria-label",toggle.title);
  }
  async function start(){
    if(inComic()||!music.src||!enabled||!music.paused)return;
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
  rotate.type="button";
  rotate.innerHTML=`<svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"
    fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="miter">
    <g transform="rotate(45 16 16)">
      <path d="M11 6h10l1 1v18l-1 1H11l-1-1V7Z"/>
      <path d="M14 22.5h4" stroke-width="2"/>
    </g>
    <path d="M3 15V9l4-4h5M9 1.8 12.2 5 9 8.2"/>
    <path d="M29 17v6l-4 4h-5m3 3.2L19.8 27l3.2-3.2"/>
  </svg>`;
  rotate.onclick=()=>parent.studioOrientation?.rotate();
  const align=()=>{
    if(!toggle.offsetWidth)return;
    const r=toggle.getBoundingClientRect();
    rotate.style.top=(r.top+(r.height-rotate.offsetHeight)/2)+"px";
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
  // При смене уровня содержимое открытого окна создаётся заново.
  const equipment=document.getElementById("equipment");
  new MutationObserver(()=>{
    if(equipment.open && open.at(-1)===equipment && toggle.parentNode!==equipment){
      equipment.append(toggle,rotate);
      align();
    }
  }).observe(equipment,{childList:true});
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
