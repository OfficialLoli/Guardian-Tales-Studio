// Both public repositories use the same GitHub REST quota.
const memory=new Map(), pending=new Map();
const pauseKey="gtstudio:github:pause";
function read(key){
  try{return JSON.parse(localStorage.getItem(key))??memory.get(key)}
  catch{return memory.get(key)}
}
function save(key,value){
  memory.set(key,value);
  try{localStorage.setItem(key,JSON.stringify(value))}catch{}
}
async function refresh(url,parse){
  const key="gtstudio:list:"+url;
  const state=read(key);
  const items=Array.isArray(state?.items)?state.items:null;
  if(items && state.expires>Date.now())return {items,saved:false};
  if(read(pauseKey)>Date.now() || read(key+":retry")>Date.now())
    return {items,saved:true};
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),9000);
  try{
    const response=await fetch(url,{signal:controller.signal,cache:"no-cache"});
    if(response.status===429 || response.status===403 || response.headers.get("x-ratelimit-remaining")==="0"){
      const reset=Number(response.headers.get("x-ratelimit-reset"))*1000;
      const retry=Number(response.headers.get("retry-after"))*1000;
      const until=Math.max(reset>Date.now()?reset+2000:0,retry>0?Date.now()+retry:0);
      save(pauseKey,Math.max(read(pauseKey)||0,until||Date.now()+3600000));
    }
    if(!response.ok)throw Error("GitHub HTTP "+response.status);
    const list=parse(await response.json());
    save(key,{items:list,expires:Date.now()+900000});
    return {items:list,saved:false};
  }catch(error){
    if(!(read(pauseKey)>Date.now()))save(key+":retry",Date.now()+60000);
    console.warn("Используем резервный список",url,error);
    return {items,saved:true};
  }finally{clearTimeout(timer)}
}
export function githubList(url,parse){
  if(!pending.has(url))pending.set(url,refresh(url,parse).finally(()=>pending.delete(url)));
  return pending.get(url);
}
