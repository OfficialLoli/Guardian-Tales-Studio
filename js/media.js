(() => {
  const music = new Audio();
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
    try{await music.play();blocked=false}
    catch(err){if(err.name!=="AbortError")blocked=true}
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
    music.src=data?URL.createObjectURL(data):"media/music.ogg";
    delete window.musicRequest;
    start();
  });
  for(const event of ["click","keydown"])
    document.addEventListener(event,e=>{if(!toggle.contains(e.target))start()},true);
  // Only elements in the top modal can receive clicks while showModal is active.
  const open=[];
  const observer=new MutationObserver(records=>{
    for(const {target,attributeName} of records){
      if(attributeName!=="open")continue;
      const i=open.indexOf(target);
      if(i>=0)open.splice(i,1);
      if(target.open)open.push(target);
    }
    const host=open.at(-1)||document.body;
    if(toggle.parentNode!==host)host.append(toggle);
  });
  for(const d of document.querySelectorAll("dialog"))
    observer.observe(d,{attributes:true,attributeFilter:["open"],childList:true});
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
