// The feed is independent of the pinned comic library.
window.GTNews = (() => {
  const repo="OfficialLoli/NewsGT_RU";
  const raw="https://raw.githubusercontent.com/"+repo+"/main/";
  const day=86400000;
  function published(order){
    if(typeof order!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(order))return NaN;
    const t=Date.parse(order+"T00:00:00Z");
    return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===order?t:NaN;
  }
  function fresh(order,now=new Date()){
    // Compare calendar dates independently of daylight saving transitions.
    const delta=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())-published(order);
    return delta>=0 && delta<21*day;
  }
  async function get(url){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
    try{
      const response=await fetch(url,{signal:controller.signal,cache:"no-cache"});
      if(!response.ok)throw Error(url+" HTTP "+response.status);
      return await response.json();
    }finally{clearTimeout(timer)}
  }
  async function remote(config){
    const {githubList}=await import("./github-list.js");
    const result=await githubList("https://api.github.com/repos/"+repo+"/git/trees/main?recursive=1",data=>{
      if(data.truncated)throw Error("Неполный список новостей");
      return data.tree.filter(x=>x.type==="blob"&&/^(?:[0-9]{4}\/)?[^_./][^/]*\/post\.json$/.test(x.path))
        .map(x=>x.path.slice(0,-"/post.json".length));
    });
    const folders=result.items ?? config.fallbackFolders ?? [];
    return folders.map(id=>({id,path:raw+id.split("/").map(encodeURIComponent).join("/")+"/",github:true}));
  }
  function asset(name,insideDone){
    const path=String(name||"").replace(/^\.\//,"");
    if(!path||path.split("/").some(part=>!part||part===".."||part==="."))return "";
    const relative=insideDone&&!path.includes("/")?"Done/"+path:path;
    return relative.split("/").map(encodeURIComponent).join("/");
  }
  async function load(localFolders){
    const config=await get("news/news-config.json").catch(()=>({source:"local"}));
    let jobs=[];
    if(config.source!=="local")jobs=await remote(config);
    if(config.source!=="github"||!jobs.length){
      const ids=await localFolders().catch(()=>[]);
      jobs.push(...ids.filter(id=>!id.startsWith("_")).map(id=>({id,path:"news/"+id+"/"})));
    }
    const posts=new Map();
    async function worker(){
      while(jobs.length){
        const {id,path,github}=jobs.shift();
        try{
          const post=await get(path+"post.json");
          if(!Number.isFinite(published(post.order))||!Array.isArray(post.blocks))continue;
          post.cover=asset(post.cover,false);
          for(const block of post.blocks){
            block.images=(block.images||[]).map(name=>asset(name,github)).filter(Boolean);
          }
          if(!github||!posts.has(id))posts.set(id,{...post,id,path});
        }catch(error){console.warn("Пропущена новость",id,error)}
      }
    }
    await Promise.all(Array.from({length:6},worker));
    return [...posts.values()].sort((a,b)=>b.order.localeCompare(a.order)||a.id.localeCompare(b.id));
  }
  return {load,fresh};
})();
