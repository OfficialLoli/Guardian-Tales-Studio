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
    label.textContent=done===total?"Готово":({character:"Герои",items:"Предметы",collections:"Коллекции",wearers:"Модели",lore:"Лор",news:"Новости"}[group]||"Данные")+"  ·  "+done+" / "+total;
  }
  async function json(url) {
    const res=await fetch(url,{cache:"no-store"});
    if(!res.ok) throw Error(url+" HTTP "+res.status);
    try {return await res.json()} catch {throw Error("Ошибка JSON в "+url)}
  }
  // Generated in the Pages artifact only.
  async function publishedFolders(){
    return json("folders.json");
  }
  async function indexed(root){
    if(root==="items")indexedItems=true;
    const index=await (fallback??=publishedFolders().catch(err=>{fallback=null;throw err}));
    return index[root]||[];
  }
  async function folders(root,inspect=false) {
    if(!inspect && location.hostname.endsWith(".github.io"))return indexed(root);
    const url=new URL(root+"/",document.baseURI);
    try {
      const res=await fetch(url,{cache:"no-store"});
      if(res.ok && res.headers.get("content-type")?.includes("text/html")){
        const html=new DOMParser().parseFromString(await res.text(),"text/html");
        const ids=new Set();
        let own=false;
        for(const a of html.querySelectorAll("a[href]")){
          const u=new URL(a.getAttribute("href"),url);
          if(u.origin!==url.origin||!u.pathname.startsWith(url.pathname))continue;
          const name=decodeURIComponent(u.pathname.slice(url.pathname.length)).replace(/\/$/,"");
          if(name==="item.json")own=true;
          if(/^[a-zA-Z0-9-][a-zA-Z0-9_.-]*$/.test(name) &&
             (u.pathname.endsWith("/")||a.matches(".icon-directory,.directory")||!name.includes(".")))ids.add(name);
        }
        if(own||ids.size||html.querySelector('#files')||html.title.startsWith('Directory listing'))return inspect?{own,children:[...ids].sort()}:[...ids].sort();
      }
    }catch(err){console.warn(root,err)}
    if(inspect)return null;
    return indexed(root);
  }
  // Directory names determine storage only. Item IDs remain global.
  const paths=new Map();
  let indexedItems=false;
  function discoverItems(){
    return once(names,"items",async()=>{
      await categories();
      const groups=new Set(store.categories.map(c=>c.id));
      const roots=await folders("items");
      const found=new Map();
      function add(path){
        if(!/^[a-zA-Z0-9-][a-zA-Z0-9_.-]*(?:\/[a-zA-Z0-9-][a-zA-Z0-9_.-]*){0,2}$/.test(path))return;
        const parts=path.split("/");
        if(parts.length===3 && !["hero_skin","costume_wp","card","unlisted"].includes(parts[0]))return;
        const id=parts.pop();
        const old=found.get(id);
        if(old&&old!==path)throw Error("Повтор ID: items/"+old+" и items/"+path);
        found.set(id,path);
      }
      const groupsInUse=roots.filter(name=>groups.has(name));
      for(const name of roots)if(!groups.has(name))add(name);
      const listings=await Promise.all(groupsInUse.map(async name=>{
        if(indexedItems)return null;
        return folders("items/"+name,true);
      }));
      await Promise.all(groupsInUse.map(async (name,i)=>{
        const dir=listings[i];
        if(!dir){
          if(indexedItems)add(name);
          else throw Error("Недоступен каталог items/"+name);
          return;
        }
        if(dir.own)add(name);
        if(!["hero_skin","costume_wp","card","unlisted"].includes(name)){
          for(const child of dir.children)add(name+"/"+child);
          return;
        }
        // Здесь возможна как папка предмета, так и группа папок.
        await Promise.all(dir.children.map(async child=>{
          const base=name+"/"+child;
          const sub=await folders("items/"+base,true);
          if(!sub || sub.own){add(base);return}
          for(const childId of sub.children)add(base+"/"+childId);
        }));
      }));
      for(const [id,path] of found)paths.set(id,"items/"+path+"/");
      return [...found.keys()].sort();
    });
  }
  function relative(path,v){return v?.startsWith("./")?path+v.slice(2):v}
  function resolveAssets(data,path){
    for(const key of ["model","face","helmet","art","bg"])if(data[key])data[key]=relative(path,data[key]);
    return data;
  }
  // Один физический каталог может описывать несколько независимых карточек.
  const rankSources=new Map();
  function expandRanks(item){
    if(!Object.hasOwn(item,"ranks"))return [item];
    const {ranks,id:folder,path,...common}=item;
    const fail=msg=>{throw Error(path+"item.json — "+msg)};
    if(!Array.isArray(ranks)||!ranks.length)fail("нужен непустой массив ranks");
    const seen=new Set();
    return ranks.map((part,index)=>{
      const variant=typeof part==="number"?{rank:part}:part;
      const rank=variant?.rank;
      if(!Number.isInteger(rank)||rank<1||rank>(item.category==="merch"?5:6)||seen.has(rank))fail("некорректное или повторное число звёзд "+rank);
      seen.add(rank);
      const id=variant.id===undefined?folder+"_"+rank:variant.id;
      if(typeof id!=="string"||!/^[a-zA-Z0-9-][a-zA-Z0-9_.-]*$/.test(id))fail("некорректный ID "+id);
      const priority=variant.priority??((common.priority??10)+index);
      return resolveAssets(structuredClone({...common,...variant,category:item.category,rank,id,path,priority,groupPriority:common.priority??10,listCategory:item.listCategory}),path);
    });
  }
  function expandCatalog(rows){
    const sources=new Map(),result=[];
    for(const row of rows){
      if(!Object.hasOwn(row,"ranks")){result.push(row);continue}
      for(const card of expandRanks(row)){
        if(sources.has(card.id)||(paths.has(card.id)&&card.id!==row.id))
          throw Error("Повтор ID "+card.id+" в "+row.path+" и "+(sources.get(card.id)?.path||paths.get(card.id)));
        sources.set(card.id,{path:row.path,folder:row.id});
        result.push(card);
      }
    }
    rankSources.clear();
    for(const [id,source] of sources)rankSources.set(id,source);
    return result;
  }
  async function readItem(id){
    await discoverItems();
    if(!rankSources.has(id)&&!paths.has(id))await once(loaded,"items",()=>load("items"));
    const folder=rankSources.get(id)?.folder??id;
    const entry=await row("items",folder,"item.json");
    const card=expandRanks(entry).find(v=>v.id===id);
    if(!card)throw Error("Вариант "+id+" отсутствует в "+entry.path+"item.json");
    return card;
  }
  async function row(root,id,file){
    if(root==="items")await discoverItems();
    const path=root==="items"?paths.get(id):root+"/"+id+"/";
    if(!path)throw Error("Предмет не найден: "+id);
    const data=await json(path+file);
    if(root==="items" && path.startsWith("items/card/"))data.category??="card";
    if(root==="items" && path.startsWith("items/game_icon/")){
      data.category="game_icon";
      data.icon ||= "icon.png";
    }
    if(root==="items" && path.startsWith("items/unlisted/")){
      // Подпапка служит для группировки, тип задаётся только в item.json.
      data.category = String(data.category ?? "").trim();
      data.icon ||= "icon.png";
      // Показываем старые иконки в новом разделе без переноса файлов.
      data.listCategory=data.category==="game_icon"?"game_icon":"unlisted";
      if(data.category &&
         !store.categories.some(c=>c.id===data.category && c.id!=="unlisted"))
        throw Error("Укажите исходную category в "+path+file);
    }
    if(root==="items" && path.startsWith("items/costume_wp/")){
      data.category ??= "costume_wp";
      const parts=path.split("/");
      if(data.category==="costume_wp" && !String(data.kind??"").trim() && parts.length===5)
        data.kind=parts[2];
    }
    const owner=root==="items" && /^items\/hero_skin\/([^/]+)\/[^/]+\/$/.exec(path);
    if(owner){
      data.category ??= "hero_skin";
      if(data.category==="hero_skin" && !data.wearers?.length)data.wearers=[owner[1]];
    }
    return resolveAssets({...data,id,path},path);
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
  const store=window.content={skinOwners:new Map(),categories:[],news:[],sets:[],items:[],wearers:Object.create(null)};
  function once(cache,key,job){
    if(!cache.has(key))cache.set(key,Promise.resolve().then(job).catch(err=>{cache.delete(key);throw err}));
    return cache.get(key);
  }
  function ids(root){if(root==="items")return discoverItems();return once(names,root,()=>folders(root))}
  function script(src){
    return new Promise((resolve,reject)=>{
      const tag=document.createElement("script");
      tag.src=src;tag.onload=resolve;tag.onerror=()=>reject(Error(src));document.head.append(tag);
    });
  }
  function spine(){
    return once(loaded,"runtime",async()=>{
      if(!window.GTSpine)await script("vendor/runtime.js");
      if(!window.GTStage)await script("js/spine.js?v=53");
    });
  }
  function categories(){
    return once(loaded,"categories",async()=>store.categories.push(...await json("items/categories.json")));
  }
  function card(id){
    return once(cards,id,async()=>{
      const record=await row("character",id,"card.json");
      const path=record.path;
      Object.assign(record,{dataFile:path+"hero.json","character-icon":path+"icon.png"});
      heroes.push(record);
      return record;
    });
  }
  function heroData(id){
    return once(loaded,"hero/"+id,async()=>{
      const {path,dataFile}=await card(id);
      const data=await json(dataFile);
      profiles.set(id,{path,data});
      return data;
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
    if(!byId.has(id))saveItem(await readItem(id));
  }
  async function wearer(id){
    if(!store.wearers[id])store.wearers[id]=await row("wearers",id,"hero.json");
  }
  async function item(id){
    const it=await readItem(id);
    if(it.listCategory==="unlisted" && !it.category)return saveItem(it);
    const deps=[categories()];
    if(it.model||it.attachment||it.pose||it.category.endsWith("_skin")||it.category==="costume_wp")deps.push(spine());
    if(it.attachment?.owner)deps.push(wearer(it.attachment.owner));
    if(it.hero&&it.pose)deps.push(card(it.hero));
    for(const ref of it.variants||[])if(ref!==id)deps.push(weapon(ref));
    if(it.wearers?.length){
      const available=await ids("character");
      for(const ref of it.wearers){
        const key=available.includes(ref)?ref:ref.replace(/_[1-6]$/,"");
        deps.push(available.includes(key)?(it.category==="portrait_skin"?heroData(key):card(key)):wearer(ref));
      }
    }
    await Promise.all(deps);
    return saveItem(await pose(it));
  }
  async function profile(id){
    const data=structuredClone(await heroData(id));
    const refs=data.ability?.itemIds||[];
    const available=await Promise.all(refs.map(async key=>{
      try{await weapon(key);return true}
      catch(error){
        if(error.message!=="Предмет не найден: "+key)throw error;
        console.warn("У героя "+id+" пока нет предмета "+key);
        return false;
      }
    }));
    if(refs.length)data.ability.itemIds=refs.filter((_,index)=>available[index]);
    await spine();
    return data;
  }
  const groups={lore:["lore","book.json"],news:["news","post.json"],items:["items","item.json"],sets:["collections","set.json"],list:["character","card.json"]};
  async function skinNames(catalog){
    const refs=[...new Set(catalog.filter(it=>it.category==="hero_skin"&&!it.listCategory)
      .flatMap(it=>it.wearers||[]))];
    if(!refs.length)return;
    const available=new Set(await ids("character").catch(()=>[]));
    const seen=new Map();
    async function worker(){
      while(refs.length){
        const id=refs.pop(), base=id.replace(/_[1-6]$/,"");
        const key=available.has(id)?id:available.has(base)?base:id;
        const entry=await once(seen,key,async()=>{
          try{
            if(available.has(key))return {key,name:(await card(key)).name};
            await wearer(key);
            return {key,name:store.wearers[key].name};
          }catch{return {key,name:key}}
        });
        store.skinOwners.set(id,entry);
        store.skinOwners.set(key,entry);
      }
    }
    await Promise.all(Array.from({length:5},worker));
  }
  async function load(group){
    const [root,file]=groups[group];
    if(group==="news"){
      const posts=await GTNews.load(()=>ids(root));
      lastNews=posts.length?Date.now():0;
      store.news.splice(0,store.news.length,...posts);
      update(1,1,root);
      return;
    }
    const list=await ids(root);
    if(group==="items")await categories();
    const rows=[], errors=[];
    let n=0,done=0;
    async function worker(){
      while(n<list.length){
        const id=list[n++];
        try{
          // Знания и доступные ранги читаем из самого героя при входе в раздел.
          if(group==="list")rows.push(await heroData(id));
          else rows.push(await row(root,id,file));
        }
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
    if(group==="items"){
      const catalog=expandCatalog(rows);
      await skinNames(catalog);
      store.items.length=0;byId.clear();
      for(const it of catalog)saveItem(it);
    }else if(group==="list")heroes.sort(order);
    else store[group].push(...rows);
  }
  let busy=false, timer, lastNews=0;
  async function enter(group, prepare){
    if(group==="news" && Date.now()-lastNews>300000)loaded.delete(group);
    if(!groups[group]||loaded.has(group))return;
    busy=true;
    clearTimeout(timer);
    const root=groups[group][0];
    status.querySelectorAll("[data-cover]").forEach(img=>{img.src=img.dataset.cover;delete img.dataset.cover});
    status.querySelector(".caption").textContent=({list:"Герои",items:"Предметы",sets:"Коллекции",lore:"Лор",news:"Новости"})[group];
    update(0,1,root);
    label.textContent="Открываем раздел…";
    const delay=setTimeout(()=>{status.hidden=false;status.classList.remove("complete")},120);
    try{await once(loaded,group,()=>prepare ? prepare((n,total)=>update(n,total,root)) : load(group))}
    finally{
      clearTimeout(delay);busy=false;
      status.classList.add("complete");timer=setTimeout(()=>status.hidden=true,460);
    }
  }
  return {enter,profile,item,byId,loadedHero:id=>profiles.get(id)?.data,ready:Promise.resolve(),get busy(){return busy}};
})();
