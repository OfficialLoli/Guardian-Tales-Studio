// Only folder names are needed when the server hides its directory listing.
window.projectFiles = (() => {
  let fallback;
  const profiles = new Map();
  const status = document.getElementById("loading");
  const meter=status.querySelector(".meter"), percent=status.querySelector("b"), label=status.querySelector(".count span");
  function update(done,total,group){
    const value=total?Math.floor(100*done/total):100;
    meter.style.setProperty("--p",value+"%");
    meter.setAttribute("aria-valuenow",value);
    percent.textContent=value+"%";
    label.textContent=done===total?"Готово":({character:"Герои",items:"Предметы",collections:"Коллекции",wearers:"Модели",news:"Новости"}[group]||"Данные")+"  ·  "+done+" / "+total;
  }
  function finish(){
    status.classList.add("complete");
    setTimeout(()=>status.remove(),480);
  }
  async function json(url) {
    const res=await fetch(url,{cache:"no-store"});
    if(!res.ok) throw Error(url+" HTTP "+res.status);
    try {return await res.json()} catch {throw Error("Ошибка JSON в "+url)}
  }
  async function folders(root) {
    const url=new URL(root+"/",document.baseURI);
    try {
      const res=await fetch(url,{cache:"no-store"});
      if(res.ok && res.headers.get("content-type")?.includes("text/html")){
        const html=new DOMParser().parseFromString(await res.text(),"text/html");
        const ids=new Set();
        for(const a of html.querySelectorAll("a[href]")){
          const u=new URL(a.getAttribute("href"),url);
          if(u.origin!==url.origin||!u.pathname.startsWith(url.pathname))continue;
          const name=decodeURIComponent(u.pathname.slice(url.pathname.length)).replace(/\/$/,"");
          if(/^[a-zA-Z0-9-][a-zA-Z0-9_.-]*$/.test(name) &&
             (u.pathname.endsWith("/")||a.matches(".icon-directory,.directory")||!name.includes(".")))ids.add(name);
        }
        if(ids.size||html.querySelector('#files')||html.title.startsWith('Directory listing'))return [...ids].sort();
      }
    }catch(err){console.warn(root,err)}
    const backup=await (fallback ??= json("folders.json"));
    return backup[root]||[];
  }
  function relative(path,v){return v?.startsWith("./")?path+v.slice(2):v}
  async function row(root,id,file){
    const path=root+"/"+id+"/";
    const data=await json(path+file);
    for(const key of ["model","face","helmet","art","bg"])if(data[key])data[key]=relative(path,data[key]);
    return {...data,id,path};
  }
  async function pose(it){
    if(it.category!=="portrait_skin")return it;
    const key=it.artId||it.sprite;
    for(const id of it.wearers||[]){
      const h=profiles.get(id)||profiles.get(id.replace(/_[1-6]$/,""));
      if(!h)continue;
      const entry=h.data.illustrations?.find(v=>v.id===key||(!it.artId&&v.rig?.src?.split("/").pop()==="illust_"+key+".json"));
      const rig=entry?.rig;
      if(!rig?.src)continue;
      try{
        const art=h.path+rig.src, cfg=await json(art);
        const exists=async u=>{const r=await fetch(u,{method:"HEAD"});await r.arrayBuffer();return r.ok&&r.headers.get("content-length")!=="0"&&!r.headers.get('content-type')?.includes('text/html')};
        const ok=await Promise.all(["skeleton","atlas","texture"].map(k=>cfg[k]&&exists(new URL(cfg[k],new URL(art,document.baseURI)))));
        if(!ok.every(Boolean))continue;
        const bg=rig.background&&await exists(h.path+rig.background)?h.path+rig.background:it.bg;
        if(bg)return {...it,art,bg,artLoop:rig.loop||it.artLoop};
      }catch(err){console.warn(err)}
    }
    return it;
  }
  async function load(){
    const categories=await json("items/categories.json");
    const groups={character:"card.json",items:"item.json",collections:"set.json",wearers:"hero.json",news:"post.json"};
    const rows={},groupsByJob=[],jobs=[];
    for(const [root,ids] of await Promise.all(Object.keys(groups).map(async root=>[root,await folders(root)]))){
      rows[root]=[];
      for(const id of ids){groupsByJob.push(root);jobs.push(async()=>{
        const record=await row(root,id,groups[root]);
        if(root==="character"){
          const path=record.path,dataFile=path+"hero.json",data=await json(dataFile);
          profiles.set(id,{path,data});
          Object.assign(record,{dataFile,"character-icon":path+"icon.png",entries:data.progress?.entries||[]});
        }
        rows[root].push(record);
      });}
    }
    let n=0,done=0;const errors=[];
    async function worker(){
      while(n<jobs.length){
        try{await jobs[n++]()}catch(err){errors.push(err.message)}
        if(++done%10===0)update(done,jobs.length,groupsByJob[done-1]);
      }
    }
    await Promise.all(Array.from({length:6},worker));
    update(done,done);
    if(errors.length){
      console.warn(errors);
      const note=document.createElement("button");
      note.className="file-warning";
      note.textContent="Пропущено файлов — "+errors.length+". "+errors[0]+"  ×";
      note.onclick=()=>note.remove();
      document.body.append(note);
      setTimeout(()=>note.remove(),9000);
    }
    for(const list of Object.values(rows))list.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
    rows.news.sort((a,b)=>String(b.order??b.id).localeCompare(String(a.order??a.id)));
    window.GTKnowledge=rows.character;
    window.GTCharacters={};
    window.content={categories,items:rows.items,sets:rows.collections,news:rows.news,wearers:Object.fromEntries(rows.wearers.map(w=>[w.id,w]))};
  }
  return {finish,ready:load(),item:async id=>pose(await row("items",id,"item.json"))};
})();
