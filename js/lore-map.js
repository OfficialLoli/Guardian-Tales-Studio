function loreMapView(map,world,esc,difficulty){
  const n=Number(world.id.split("-")[1]);
  const theme=n<=11?"paper":n<=17?"city":n===18?"labose":"island";
  return `<section class="lr-local ${theme} w${n}" data-world="${n}" data-difficulty="${esc(difficulty)}">
    <div class="lr-pan"></div>
    <div class="lr-switch"></div>
    <aside><button aria-label="Увеличить">+</button><button aria-label="Показать целиком">⛶</button><button aria-label="Уменьшить">−</button></aside>
    <div class="lr-caption" ${map.showCaption===false?"hidden":""}><small>Сложность ${esc(difficulty)}</small>${esc(world.label)} <b>${esc(world.title)}</b></div>
  </section>`;
}

function loreStars(n){
  const count=Math.max(0,Math.min(3,Number(n.stars??(n.label?3:1))));
  return '<img src="lore/pins/star.png" alt="★">'.repeat(count);
}

function stageLocation(map,node,esc){
  const terrain=map.layerImages?.[node.layer]??map.image;
  const visible=item=>item.layer==null||item.layer===node.layer;
  return `<svg class="lr-inset" viewBox="0 0 ${map.width} ${map.height}">
    ${terrain?`<image href="lore/${esc(terrain)}" width="100%" height="100%"/>`:""}
    ${map.paths.filter(visible).map(line=>`<polyline points="${(line.points||line).map(p=>p.join(",")).join(" ")}"/>`).join("")}
    ${map.nodes.filter(visible).map(p=>`<circle cx="${p.x}" cy="${p.y}" r="11"/>`).join("")}
    <circle class="here" cx="${node.x}" cy="${node.y}" r="26"/>
  </svg>`;
}

function showLoreStage(root,n,world,difficulty,esc,map){
  const title=root.parentNode.querySelector(".titlebar b"),original=title.textContent;
  const panel=document.createElement("section"),focus=document.activeElement;
  const areas=(n.areas||[]).filter(a=>a.title?.trim()), quests=n.quests||[],rewards=n.rewards||[];
  title.textContent="Начать этап";
  panel.className="lr-detail";
  panel.setAttribute("role","dialog");
  panel.setAttribute("aria-label",n.title||n.label||"Подэтап");
  panel.innerHTML=`<article>
    <header>${esc(world.label)} ${esc(world.title)} ${n.level?'<b>Ур. '+esc(n.level)+'</b>':''}</header>
    <h2>${esc(n.title||n.label||"Подэтап")} </h2>
    ${rewards.length?`<div>Главные награды　${rewards.length}/${rewards.length}</div><div class="lr-loot">${rewards.map(r=>`<span>${r.icon?`<img src="lore/${esc(r.icon)}" alt="">`:"<b>✓</b>"}${esc(r.title??r)}</span>`).join("")}</div>`:''}
    <div class="lr-mini"></div>
    <nav>${areas.map((a,i)=>`<button data-area="${i}">${esc(a.title)}</button>`).join("")}</nav>
    <p>${esc(n.description)}</p>
  </article>
  <article>
    <header>${loreStars(n)}<button class="lr-close" aria-label="Закрыть">×</button></header>
    <div class="lr-stats"><strong>Сложность</strong> ${esc(difficulty)}
      ${n.monsterLevel?'<br>Уровень монстра　'+esc(n.monsterLevel):''}
      ${n.element?'<br>Рекомендованный тип　'+esc(n.element):''}</div>
    <div class="lr-qtitle">Список Квестов</div>
    <div class="lr-quests">${quests.map(q=>`<div class="${q.main?'main':''}">${esc(q.title??q)}</div>`).join('')}</div>
    <footer><button disabled><span class="lr-lock"></span> Вход</button></footer>
  </article>`;
  const buttons=panel.querySelectorAll("[data-area]");
  function area(i){
    const a=areas[i];
    buttons.forEach((b,j)=>b.setAttribute("aria-pressed",j===i));
    panel.querySelector("p").textContent=a?.description||n.description||"";
  }
  buttons.forEach((b,i)=>b.onclick=()=>area(i));
  panel.querySelector(".lr-mini").innerHTML=stageLocation(map,n,esc);
  area(0);
  for(const el of root.children)el.inert=true;
  root.append(panel);
  const close=panel.querySelector(".lr-close");
  close.onclick=()=>{
    panel.remove();title.textContent=original;
    for(const el of root.children)el.inert=false;
    focus?.focus({preventScroll:true});
  };
  panel.onclick=e=>{if(e.target===panel)close.click()};
  close.focus({preventScroll:true});
}

function attachLoreMap(root,map,world,difficulty,esc) {
  const pane=root.querySelector(".lr-pan"),switcher=root.querySelector(".lr-switch");
  const {width:w,height:h,layers=[]}=map;
  const paper=root.classList.contains('paper');
  const cardMarkers=root.matches('.w15,.w16');
  let layer=map.initial??0;
  function marker(n,i){
    const type=n.type||(n.label?"main":"quest");
    // The extracted world-map markers are authored at game scale.  Keep the
    // chapter markers large enough to read after the map is fitted into the
    // desktop window, while side encounters stay compact.
    const size=Number(n.iconSize)||(type==="main"?(paper?92:cardMarkers?154:118):58);
    const icon=n.icon||('pins/sub_'+(type==='battle'?'battle':type==='puzzle'?'puzzle':'quest')+'_1.png');
    return `<g transform="translate(${n.x} ${n.y})">
      <foreignObject x="${cardMarkers?-110:-75}" y="-90" width="${cardMarkers?220:150}" height="180">
        <button xmlns="http://www.w3.org/1999/xhtml" class="lr-pin ${type==='main'?'major':'minor'}${cardMarkers&&type==='main'?' card':''}" style="--size:${size}px;--angle:${i%2?5:-5}deg" data-pin="${i}" aria-label="${esc(n.title||n.label||'Подэтап '+(i+1))}">
          <i><img draggable="false" src="lore/${esc(icon)}" alt=""></i>
          ${n.label?`<b>${esc(n.label.split('-').pop())}</b>`:''}
          <span>${loreStars(n)}</span>
        </button>
      </foreignObject></g>`;
  }
  const arrow=`<svg viewBox="0 0 64 72" aria-hidden="true">
    <path d="M47 4 9 36 47 68 55 54 35 36 55 18Z" fill="#b46d35" stroke="#29172c" stroke-width="5" stroke-linejoin="round"/>
    <path d="M47 4 9 36 47 65 51 54 29 36 53 16Z" fill="#ffe1a0" stroke="#fff9dc" stroke-width="3"/>
    <path d="M10 36 47 5 50 12 23 36Z" fill="white"/>
    <path d="M41 36 56 24 52 36 56 48Z" fill="#7cfaff" stroke="#285877" stroke-width="2"/>
  </svg>`;
  let svg;
  function draw(){
    root.dataset.layer=layer;
    const visible=n=>n.layer==null||n.layer===layer;
    switcher.innerHTML=layers.length?`<button aria-label="Предыдущая карта" ${layer===0?'disabled':''}>${arrow}</button><b>${esc(layers[layer])}</b><button aria-label="Следующая карта" ${layer===layers.length-1?'disabled':''}>${arrow}</button>`:'';
    switcher.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{layer+=i?1:-1;draw()});
    const nodes=map.nodes.filter(visible);
    const terrain=map.layerImages?.[layer]??map.image;
    const districts=root.matches(".w14")&&terrain?nodes.map(n=>`<svg x="${n.x-150}" y="${n.y-150}" width="300" height="300" viewBox="0 0 420 420" class="district">
      <image href="lore/${esc(terrain)}" width="1600" height="1000" x="-${n.x%960}" y="-${n.y%450}"/>
      <rect x="1" y="1" width="418" height="418" fill="none"/></svg>`).join(""):"";
    pane.innerHTML=`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      ${terrain?`<image class="terrain" href="lore/${esc(terrain)}" width="100%" height="100%"/>`:""}
      ${map.decoration?`<image href="lore/${esc(map.decoration)}" width="100%" height="100%"/>`:""}
      ${districts}
      ${root.matches('.labose[data-layer="1"]')?nodes.map(loreIsland).join(''):''}
      ${map.paths.filter(visible).map(line=>`<polyline points="${(line.points||line).map(p=>p.join(",")).join(" ")}"/>`).join("")}
      ${map.nodes.map((n,i)=>visible(n)?marker(n,i):"").join("")}
    </svg>`;
    svg=pane.querySelector('svg');
    const xs=nodes.map(n=>n.x),ys=nodes.map(n=>n.y);
    const mid=a=>(Math.min(...a)+Math.max(...a))/2;
    zoom=layers.length?Math.min(1.05,Math.min(850/(Math.max(...xs)-Math.min(...xs)+165),380/(Math.max(...ys)-Math.min(...ys)+160))):min*(paper?1.82:1.26);
    x=(w/2-mid(xs))*zoom;y=(h/2-mid(ys))*zoom+(layers.length?69:15);
    if(layers.length)min=Math.min(W/w,H/h,zoom);
    paint();
  }
  const W=pane.clientWidth,H=pane.clientHeight;let min=Math.min(W/w,H/h);
  let zoom=min,x=0,y=0;
  const clamp=(n,limit)=>Math.max(-limit,Math.min(n,limit));
  function paint() {
    x=clamp(x,Math.max(0,(zoom*w-W)/2)+W*.2);
    y=clamp(y,Math.max(0,(zoom*h-H)/2)+H*.2);
    svg.style.setProperty("--size-factor",Math.max(.55,Math.min(1.45,.82/zoom)));
    svg.style.transform=`translate(${x+(W-w*zoom)/2}px,${y+(H-h*zoom)/2}px) scale(${zoom})`;
  }
  function change(factor,cx=0,cy=0){
    const next=Math.max(min,Math.min(min*5,zoom*factor));
    x=cx+(x-cx)*next/zoom; y=cy+(y-cy)*next/zoom;
    zoom=next; paint();
  }
  const point=e=>{
    const r=pane.getBoundingClientRect();
    return [(e.clientX-r.left)*W/r.width-W/2,(e.clientY-r.top)*H/r.height-H/2];
  };
  pane.onwheel=e=>{e.preventDefault();change(Math.exp(-e.deltaY*.0015),...point(e))};
  const fingers=new Map();
  function gesture(){
    const [a,b=a]=fingers.values();
    return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])];
  }
  let tap;
  const openPin=b=>showLoreStage(root,map.nodes[+b.dataset.pin],world,difficulty,esc,map);
  pane.onclick=e=>{const b=e.target.closest("[data-pin]");if(!e.detail&&b)openPin(b)};
  pane.onpointerdown=e=>{
    if(e.button!==0)return;
    tap=fingers.size?null:{btn:e.target.closest("[data-pin]"),x:e.clientX,y:e.clientY};
    pane.setPointerCapture(e.pointerId); fingers.set(e.pointerId,point(e));
  };
  pane.onpointermove=e=>{
    if(!fingers.has(e.pointerId))return;
    if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>5)tap=null;
    const [u,v,d]=gesture();
    fingers.set(e.pointerId,point(e));
    const [a,b,r]=gesture();
    x+=a-u;y+=b-v;change(d?r/d:1,a,b);
  };
  pane.onlostpointercapture=pane.onpointercancel=e=>{if(fingers.delete(e.pointerId))tap=null};
  pane.onpointerup=e=>{if(fingers.delete(e.pointerId)&&tap?.btn)openPin(tap.btn);tap=null};
  const [plus,fit,minus]=root.querySelectorAll("aside button");
  plus.onclick=()=>change(1.3);
  minus.onclick=()=>change(1/1.3);
  fit.onclick=()=>{x=y=0;zoom=min;paint()};
  draw();
}

// Ступенчатый рельеф. Порядок рядов задаёт перекрытие граней.
function loreIsland(node,index){
  const blocks=[];
  for(let row=-4;row<=4;row++){
    for(let col=-5;col<=5;col++){
      const radius=row*row+col*col;
      if(radius>20+Math.sin(index+col*19)*4)continue;
      const x=col*36+(row%2)*18,y=row*19;
      const h=radius<8?24:Math.round(30+18*Math.sin(col*9+row*7+index)+(row<0?35:0));
      blocks.push(`<g transform="translate(${x} ${y-h+20})">
        <path fill="#395896" d="M-18 0L0 10v${h+20}l-18 -10Z"/>
        <path fill="#5375b8" d="M18 0L0 10v${h+20}l18 -10Z"/>
        <path fill="#91bdf6" d="M-18 0L0 10 18 0 0 -10Z"/>
      </g>`);
    }
  }
  return `<g transform="translate(${node.x} ${node.y}) scale(${node.label?1.12:.45})">${blocks.join('')}</g>`;
}
