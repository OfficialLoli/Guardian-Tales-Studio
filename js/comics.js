const repo="OfficialLoli/ComicsGT_RUS";
const raw="https://raw.githubusercontent.com/"+repo+"/main/";
const compare=new Intl.Collator("ru",{numeric:true});
const valid=name=>typeof name==="string" && !/[\\/]/.test(name) && /\.(png|jpe?g|webp|gif|avif)$/i.test(name);
const safe=name=>encodeURIComponent(name).replace(/'/g,"%27");
const escapeText=t=>String(t).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");

export function catalogue(names,base){
  const sections=[new Map(),new Map()];
  for(const name of new Set(names)){
    if(!valid(name))continue;
    const match=/^(\d{1,5})\s*[.)_-]?\s*(.*?)\.[^.]+$/.exec(name);
    if(!match)continue;
    const number=Number(match[1]);
    const series=/^0\d\d$/.test(match[1])?0:1;
    const map=sections[series];
    if(!map.has(number))map.set(number,[]);
    map.get(number).push({label:match[1],title:match[2]||"Выпуск "+match[1],url:base+safe(name)});
  }
  return sections.map((map,series)=>{
    const rows=[];
    if(!map.size)return rows;
    const last=Math.max(...map.keys());
    for(let i=map.has(0)?0:1;i<=last;i++){
      const copies=map.get(i);
      if(copies)rows.push(...copies.sort((a,b)=>compare.compare(a.title,b.title)));
      else rows.push({label:String(i).padStart(series?1:3,"0")});
    }
    return rows;
  });
}
async function request(path){
  const abort=new AbortController();
  const timer=setTimeout(()=>abort.abort(),9000);
  try{
    const response=await fetch(path,{signal:abort.signal,cache:"no-cache"});
    if(!response.ok)throw Error("HTTP "+response.status);
    return await response.text();
  }finally{clearTimeout(timer)}
}
async function localNames(config){
  if(config.localFiles?.length)return config.localFiles;
  if(!location.hostname.endsWith(".github.io")){
    try{
      const root=new URL("comics/",document.baseURI);
      const html=new DOMParser().parseFromString(await request(root),"text/html");
      const names=[];
      for(const link of html.querySelectorAll("a[href]")){
        const url=new URL(link.getAttribute("href"),root);
        if(url.origin!==root.origin||!url.pathname.startsWith(root.pathname))continue;
        const name=decodeURIComponent(url.pathname.slice(root.pathname.length));
        if(valid(name))names.push(name);
      }
      if(names.length)return names;
    }catch{/* Статическая сборка без листинга папок. */}
  }
  try{return JSON.parse(await request("comics/index.json"))}catch{return []}
}
const backupKey="gtstudio:"+repo+":main:v1";
function savedNames(){
  try{
    const names=JSON.parse(localStorage.getItem(backupKey));
    if(Array.isArray(names)&&names.length&&names.every(valid))return names;
  }catch{/* Хранилище браузера отключено. */}
}
export function theme(date=new Date()){
  const m=date.getMonth()+1, day=m*100+date.getDate(), year=date.getFullYear();
  if(day>=1215||day<=114)return "new-year";
  if(day>=1024&&day<=1101)return "halloween";
  if(day===214)return 4;
  if(day===308)return 5;
  if(day===401)return 7;
  if(day===601)return 8;
  if(day===728)return 9;
  if(day===730)return 10;
  // Православная Пасха по юлианской пасхалии с переводом в местную дату.
  const d=(19*(year%19)+15)%30;
  const e=(2*(year%4)+4*(year%7)-d+34)%7;
  const offset=Math.floor(year/100)-Math.floor(year/400)-2;
  const easter=new Date(year,2,22+d+e+offset);
  if(day===(easter.getMonth()+1)*100+easter.getDate())return 6;
  return Math.floor((m%12)/3);
}
// Основа — оригинальная иконка. Координаты сгибов и силуэт не меняются.
const palettes=[
  ["#326ab7","#93dafd","#fafaff"],["#ef88a6","#ffe3eb","#fff5f0"],
  ["#0ebbc2","#ffe99a","#fff5b4"],["#e96a25","#ffbf67","#ffed99"],
  ["#cd265f","#ff9bb5","#ffd6dc"],["#40bd9c","#b3ffe9","#fff4a8"],
  ["#9763dc","#ffcdf8","#fff6ad"],["#ffac29","#fff799","#68ddf7"],
  ["#3399ee","#b6ffff","#ffdc50"],["#112977","#4b7ada","#ffd054"],
  ["#8433b5","#ff9cc9","#ffda6f"]
];
export function seasonalIcon(id){
  const [sky,haze,accent]=palettes[id];
  const base="assets/ui/chronicles/";
  const shape="M0 367L7 374L46 375L49 360Q27 338 54 326Q61 232 104 194C70 130 153 18 215 0H316Q381 29 359 88Q534 121 555 303Q603 310 548 359L549 375L640 381V483L582 531V640H0Z";
  const badge=(i,x,y,w)=>{
    const row=Math.floor(i/3),col=i%3;
    const top=[0,313,632,941][row],bottom=[311,631,940,1254][row];
    return `<g transform="translate(${x} ${y}) scale(${w/418})"><clipPath id="badge-${i}-${x}"><rect width="418" height="${bottom-top}"/></clipPath><g clip-path="url(#badge-${i}-${x})"><image x="${-col*418}" y="${-top}" href="${base}badges.webp" width="1254" height="1254"/></g></g>`;
  };
  const spark=(x,y,n,color)=>`<path fill="${color}" transform="translate(${x} ${y}) scale(${n})" d="M0-24Q3-3 20 0Q3 3 0 24Q-3 3-20 0Q-3-3 0-24"/>`;
  const heart=(x,y,n)=>`<path transform="translate(${x} ${y}) scale(${n})" fill="#ee365b" stroke="#942641" stroke-width="5" d="M0 27C-67-18-15-48 0-21C15-48 67-18 0 27Z"/>`;
  const stars=[[48,56,1.3],[81,100,.5],[38,229,.7],[397,39,.8],[590,233,1],[608,559,.6]]
    .map(([x,y,n],i)=>spark(x,y,n,i%2?accent:"#fff")).join("");
  const fireworks=[65,448].map(x=>Array.from({length:10},(_,i)=>
    `<path transform="translate(${x} 65) rotate(${36*i})" d="M0-24L0-51" stroke="${i%2?accent:"#fff"}" stroke-width="9" stroke-linecap="round"/>`).join("")).join("");
  const trim=id===4?heart(52,101,1)+heart(420,49,.7):id===9?fireworks:id===10?badge(11,-22,61,195):stars;
  const boxPrint=id===4?heart(188,590,.83)+heart(490,590,.83):
    spark(178,585,1.25,accent)+spark(467,587,1,accent)+spark(510,570,.55,"#fff");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640">
    <defs><clipPath id="chronicles-cut"><path d="${shape}"/></clipPath>
    <linearGradient id="chronicles-sky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="${haze}"/></linearGradient></defs>
    <rect width="640" height="640" fill="url(#chronicles-sky)"/>${trim}
    <image href="${base}halloween.webp" width="640" height="640" clip-path="url(#chronicles-cut)"/>
    <path d="M0 530L96 537L94 640H0Z" fill="#a16e48"/>
    <path d="M111 538L566 531V640H110Z" fill="#d39e67"/>
    <path d="M0 525L103 531L573 525V640M103 531L101 640" fill="none" stroke="#080505" stroke-width="13"/>
    ${boxPrint}${badge(id,273,537,126)}
    ${badge(id,id===9?386:399,id===9?5:12,id===9?269:250)}
  </svg>`;
}
let midnight;
function decorate(pin){
  clearTimeout(midnight);
  if(!pin.isConnected)return;
  const icon=pin.querySelector(".comic-icon"), now=new Date(), id=theme(now);
  icon.innerHTML="";
  if(typeof id==="string"){
    icon.style.background='center/cover url("assets/ui/chronicles/'+id+'.webp")';
  }else{
    icon.style.background="transparent";
    icon.innerHTML=seasonalIcon(id);
  }
  const next=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
  midnight=setTimeout(()=>decorate(pin),next-now+150);
}
let githubCache;
export async function collect(){
  const cfg=JSON.parse(await request("news/comics.json"));
  if(cfg.source==="local")return {groups:catalogue(await localNames(cfg),"comics/")};
  if(cfg.source!=="github")throw Error("Неизвестный источник комиксов");
  if(githubCache && Date.now()-githubCache.time<300000)return githubCache;
  try{
    const files=JSON.parse(await request("https://api.github.com/repos/"+repo+"/contents/?ref=main"));
    const names=files.filter(f=>f.type==="file" && f.path===f.name && valid(f.name)).map(f=>f.name);
    if(!names.length)throw Error("Пустой ответ GitHub");
    try{localStorage.setItem(backupKey,JSON.stringify(names))}catch{/* Доступен резерв сборки. */}
    githubCache={groups:catalogue(names,raw),time:Date.now()};
    return githubCache;
  }catch{
    return {groups:catalogue(savedNames()??JSON.parse(await request("news/comics-github.json")),raw),saved:true};
  }
}
function enlarge(light,src){
  const picture=light.querySelector("img"), old=picture.alt;
  picture.src=src;
  picture.alt="Кантерберийские Хроники";
  light.classList.add("comic-light");
  const button=document.createElement("button");
  button.type="button";
  button.className="comic-toggle";
  picture.replaceWith(button);
  button.append(picture);
  button.setAttribute("aria-label","Увеличить");
  button.onclick=event=>{
    const rect=picture.getBoundingClientRect();
    const x=event.detail?(event.clientX-rect.left)/rect.width:.5;
    const y=event.detail?(event.clientY-rect.top)/rect.height:.5;
    const zoom=light.classList.toggle("comic-zoomed");
    button.setAttribute("aria-label",zoom?"Вписать в экран":"Увеличить");
    light.scrollTo(zoom?picture.offsetWidth*x-light.clientWidth/2:0,
                   zoom?picture.offsetHeight*y-light.clientHeight/2:0);
  };
  light.addEventListener("close",()=>{
    light.classList.remove("comic-light","comic-zoomed");
    button.replaceWith(picture);
    picture.alt=old;
    picture.removeAttribute("src");
  },{once:true});
  light.showModal();
  light.scrollTo(0,0);
}
export async function mount(pin,light){
  decorate(pin);
  const head=pin.querySelector(".comic-head"),info=head.querySelector("small");
  const list=pin.querySelector("#comic-list");
  let result;
  try{result=await collect()}catch(err){
    console.warn(err);
    info.textContent="Не удалось загрузить список";
    return;
  }
  if(!pin.isConnected)return;
  const {groups,saved}=result;
  const count=groups.flat().filter(row=>row.url).length;
  info.textContent=count?"Переведено выпусков: "+count+(saved?" · Сохранённый список":""):"Пока нет выпусков";
  if(!count)return;
  head.disabled=false;
  head.onclick=()=>{
    list.hidden=!list.hidden;
    head.setAttribute("aria-expanded",String(!list.hidden));
    if(!list.hidden)pin.parentElement.scrollTop=0;
  };
  list.innerHTML=groups.map((rows,g)=>rows.length?
    `<h3>${g?"Выпуски 1, 2, 3…":"Выпуски 001, 002, 003…"}</h3>`+
    rows.map((row,i)=>`<button type="button" class="comic-row" data-series="${g}" data-index="${i}" ${row.url?'aria-expanded="false"':'disabled'}>
      <b>${row.label}</b><span>${row.url?escapeText(row.title):"Перевод пока недоступен"}</span>
      ${row.url?'<em aria-hidden="true">›</em>':'<svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M4 8V5a4 4 0 0 1 8 0v3"/><rect y="7" width="16" height="11" rx="2" fill="currentColor"/></svg>'}</button>`).join(""):"").join("");
  let open,body;
  list.onclick=event=>{
    const row=event.target.closest(".comic-row");
    if(!row||row.disabled)return;
    const issue=groups[row.dataset.series][row.dataset.index];
    if(!issue?.url)return;
    body?.remove();
    open?.setAttribute("aria-expanded","false");
    if(open===row){open=null;return}
    open=row;
    row.setAttribute("aria-expanded","true");
    body=document.createElement("div");
    body.className="comic-page";
    const zoom=document.createElement("button");
    zoom.type="button";
    zoom.setAttribute("aria-label","Увеличить — "+issue.title);
    const img=new Image();
    img.alt=issue.title;
    img.decoding="async";
    const load=()=>{zoom.disabled=true;img.hidden=true;img.src=issue.url};
    img.onload=()=>{zoom.disabled=false;img.hidden=false};
    img.onerror=()=>{
      zoom.disabled=false;
      zoom.textContent="Не удалось загрузить выпуск. Повторить";
      zoom.onclick=()=>{zoom.replaceChildren(img);zoom.onclick=show;load()};
    };
    const show=()=>enlarge(light,issue.url);
    zoom.onclick=show;
    zoom.append(img);
    body.append(zoom);
    row.after(body);
    load();
    list.scrollTop=row.offsetTop;
  };
}
