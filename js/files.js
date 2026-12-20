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
  const loaded=new Map(), names=new Map(), cards=new Map(), byId=new Map();
  const heroes=window.GTKnowledge=[];
  window.GTCharacters={};
  const store=window.content={categories:[],news:[],sets:[],items:[],wearers:Object.create(null)};
  function once(cache,key,job){
    if(!cache.has(key))cache.set(key,Promise.resolve().then(job).catch(err=>{cache.delete(key);throw err}));
    return cache.get(key);
  }
  function ids(root){return once(names,root,()=>folders(root))}
  function script(src){
    return new Promise((resolve,reject)=>{
      const tag=document.createElement("script");
      tag.src=src;tag.onload=resolve;tag.onerror=()=>reject(Error(src));document.head.append(tag);
    });
  }
  function spine(){
    return once(loaded,"runtime",async()=>{
      if(!window.GTSpine)await script("vendor/runtime.js");
      if(!window.GTStage)await script("js/spine.js");
    });
  }
  function categories(){
    return once(loaded,"categories",async()=>store.categories.push(...await json("items/categories.json")));
  }
  function card(id){
    return once(cards,id,async()=>{
      const record=await row("character",id,"card.json");
      const path=record.path,dataFile=path+"hero.json",data=await json(dataFile);
      profiles.set(id,{path,data});
      Object.assign(record,{dataFile,"character-icon":path+"icon.png",entries:data.progress?.entries||[]});
      heroes.push(record);
      return record;
    });
  }
  function saveItem(it){
    const old=byId.get(it.id);
    if(old)store.items[store.items.indexOf(old)]=it;
    else store.items.push(it);
    byId.set(it.id,it);
    return it;
  }
  async function weapon(id){
    if(!byId.has(id))saveItem(await row("items",id,"item.json"));
  }
  async function wearer(id){
    if(!store.wearers[id])store.wearers[id]=await row("wearers",id,"hero.json");
  }
  async function item(id){
    const it=await row("items",id,"item.json");
    const deps=[categories()];
    if(it.model||it.attachment||it.pose||it.category.endsWith("_skin")||it.category==="costume_wp")deps.push(spine());
    if(it.attachment?.owner)deps.push(wearer(it.attachment.owner));
    if(it.hero&&it.pose)deps.push(card(it.hero));
    for(const ref of it.variants||[])if(ref!==id)deps.push(weapon(ref));
    if(it.wearers?.length){
      const available=await ids("character");
      for(const ref of it.wearers){
        const key=available.includes(ref)?ref:ref.replace(/_[1-6]$/,"");
        deps.push(available.includes(key)?card(key):wearer(ref));
      }
    }
    await Promise.all(deps);
    return saveItem(await pose(it));
  }
  async function profile(id){
    await card(id);
    const h=profiles.get(id);
    await Promise.all([spine(),...(h.data.ability?.itemIds||[]).map(weapon)]);
    return structuredClone(h.data);
  }
  const groups={news:["news","post.json"],items:["items","item.json"],sets:["collections","set.json"],list:["character","card.json"]};
  async function load(group){
    const [root,file]=groups[group];
    const list=await ids(root);
    if(group==="items")await categories();
    const rows=[], errors=[];
    let n=0,done=0;
    async function worker(){
      while(n<list.length){
        const id=list[n++];
        try{rows.push(group==="list"?await card(id):await row(root,id,file))}
        catch(err){errors.push(err.message)}
        update(++done,list.length,root);
      }
    }
    await Promise.all(Array.from({length:6},worker));
    if(errors.length){
      if(!rows.length)throw Error(errors[0]);
      const note=document.createElement("button");note.className="file-warning";
      note.textContent="Пропущено файлов — "+errors.length+". "+errors[0]+"  ×";
      note.onclick=()=>note.remove();document.body.append(note);setTimeout(()=>note.remove(),9000);
      console.warn(errors);
    }
    const order=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
    rows.sort(order);
    if(group==="news")rows.sort((a,b)=>String(b.order??b.id).localeCompare(String(a.order??a.id)));
    if(group==="items"){
      store.items.length=0;byId.clear();
      for(const it of rows)saveItem(it);
    }else if(group==="list")heroes.sort(order);
    else store[group].push(...rows);
  }
  let busy=false, timer;
  async function enter(group){
    if(!groups[group]||loaded.has(group))return;
    busy=true;
    clearTimeout(timer);
    const root=groups[group][0];
    status.querySelectorAll("[data-cover]").forEach(img=>{img.src=img.dataset.cover;delete img.dataset.cover});
    status.querySelector(".caption").textContent=({list:"Герои",items:"Предметы",sets:"Коллекции",news:"Новости"})[group];
    update(0,1,root);
    label.textContent="Открываем раздел…";
    const delay=setTimeout(()=>{status.hidden=false;status.classList.remove("complete")},120);
    try{await once(loaded,group,()=>load(group))}
    finally{
      clearTimeout(delay);busy=false;
      status.classList.add("complete");timer=setTimeout(()=>status.hidden=true,460);
    }
  }
  return {enter,profile,item,byId,ready:Promise.resolve(),get busy(){return busy}};
})();
