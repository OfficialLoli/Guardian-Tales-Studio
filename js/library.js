// Отдельные стили каталога не заменяют пользовательский catalog.css.
if(!document.querySelector('link[data-category-badges]')){
  const sheet=document.createElement("link");
  sheet.rel="stylesheet";
  sheet.href="css/category-badges.css?v=56";
  sheet.dataset.categoryBadges="";
  document.head.append(sheet);
}
// Один пиксель экспорта 1:1 соответствует одной единице модели.
// Ширина в единицах Spine, высота опоры от верхней границы.
const heroFrame40 = window.GTModelFrame = {
  cell: {span:66,y:0.92},
  stage: {span:140,x:0.5,y:0.81},
  // В окне оружия оставляем место под наконечником и плащом.
  get equipment(){return {span:this.stage.span,x:this.stage.x,y:0.74}}
};
document.addEventListener("load",event=>{
  const img=event.target;
  if(!img.matches?.(".tile:is(.hero_skin,.portrait_skin) > img.sprite, .hero-stage40:not(.gear-stage41) > img.static10"))return;
  const frame=img.classList.contains("sprite")?heroFrame40.cell:heroFrame40.stage;
  const w=img.naturalWidth,h=img.naturalHeight;
  if(!w||!h)return;
  let x=w/2;
  // В обрезанном PNG плащ может сдвинуть центр. Ищем две стопы в нижнем ряду.
  if(w<=256 && h<=256){
    const strip=document.createElement("canvas");
    strip.width=w;strip.height=1;
    const ctx=strip.getContext("2d");
    if(ctx)try{
      ctx.drawImage(img,0,h-1,w,1,0,0,w,1);
      const rgba=ctx.getImageData(0,0,w,1).data;
      const runs=[];
      for(let i=0;i<w;i++){
        if(rgba[i*4+3]<100)continue;
        const a=i;
        while(i+1<w && rgba[(i+1)*4+3]>=100)i++;
        runs.push([a,i+1]);
      }
      if(runs.length===2){
        const [[a,b],[c,d]]=runs;
        if(b-a>=2 && d-c>=2 && b-a<=6 && d-c<=6 && c-b<=6)x=(a+d)/2;
      }
    }catch{ /* Для внешнего изображения остаётся привязка по центру. */ }
  }
  img.style.width=(100*w/frame.span)+"%";
  img.style.left=(50-100*x/frame.span)+"%";
  img.style.top=(100*frame.y)+"%";
  img.style.visibility="visible";
},true);
// Данные выбранного раздела загружаются перед его открытием.
window.createLibrary = ({ header, esc, button, app, loadHero, openHero }) => {
  const { items, categories, sets, news } = window.content;
  const byId = projectFiles.byId;
  const state = {
    category: null,
    collection: false,
    stat: "",
    post: null,

  };
  const dialog = document.querySelector("#equipment"),
    light = document.querySelector("#light");
  const pct = (v) =>
    "+" +
    (v / 100).toLocaleString("ru-RU", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    }) +
    "%";
  const source = (it) => it.path + it.icon;
  const listOnly = it => it.listCategory==="unlisted" && !it.category;
  const staticTile = (it, html) =>
    `<span role="img" aria-label="${esc(it.name || it.id)}" title="${esc(it.name || it.id)}">${html}</span>`;
  function tile(it, level = it.grade || "", split=false, inGrid=false) {
    const limited=inGrid && it.limited_item===true && ["card","game_icon","hero_skin","costume_wp"].includes(it.category);
    
    const rank = Number(it.rank) || 0;
    const r = it.rarity ?? rank;
    const stars = ["grey","grey","blue","brown","yellow","green","green"][r];
    return `<span class="tile ${limited?"limited-item":""} r${r} ${split?"engraved":""} ${it.category==="game_icon"?"game_icon card":it.category} ${it.special?"special10":""}"><img class="sprite" style="--size:${Number(it.scale)||65}%" loading="lazy" src="${esc(source(it))}" alt="">${level ? "<small>" + level + "</small>" : ""}${flags(it,split)}<i>${(`<img src="media/ui/${r>=5?"ic_rank_star_green_00":"gacha_rank_star_"+stars}.png" alt="">`).repeat(rank)}</i></span>`;
  }
  function flags(it={book:true,exclusive:true},split=false) {
    const marks=[];
    if(it.book) marks.push("book_mark_00");
    if(split)marks.push("only_mark_engrave_01");
    else if(it.exclusive) marks.push(it.collab?"only_mark_collab_00":"only_mark_00");
    return '<span class="flags">'+marks.map(m=>`<img src="media/ui/ic_slot_${m}.png" alt="">`).join("")+'</span>';
  }
  function card(it, level, inGrid=false) {
    if(listOnly(it))return staticTile(it,tile(it,level,false,inGrid));
    return button(
      tile(it, level, false, inGrid),
      "inspect:" + it.id,
      "item-btn",
      `title="${esc(it.name)}" aria-label="${esc(it.name)}"`,
    );
  }
  function completed(s) {
    return s.items.every(part => {
      if(typeof part==="string") return byId.get(part)?.owned !== false;
      return part.owned !== false && (!part.ref || byId.get(part.ref)?.owned !== false);
    });
  }
  function partCard(s,part,index) {
    if(typeof part==="string") {
      const row=byId.get(part);
      if(!row)return "";
      const [rarity,rank]=s.grades?.[index]||[row.rarity,row.rank];
      return card({...row,book:true,rarity,rank},s.level);
    }
    const it=byId.get(part.ref);
    if(it && ["hero_skin","portrait_skin"].includes(it.category))return card({...it,book:true},s.level);
    const pic=`<span class="tile framed"><img loading="lazy" src="${esc(s.path+part.icon)}" alt=""></span>`;
    if(it && listOnly(it))return staticTile(it,pic);
    return it ? button(pic,"inspect:"+it.id,"item-btn",`aria-label="${esc(it.name)}"`) : button(pic,"part:"+s.id+":"+s.items.indexOf(part),"item-btn",'aria-label="Увеличить изображение"');
  }
  const filters={"":"Все коллекции",gear:"Коллекция экипировки",skins:"Коллекция костюмов",ATK:"АТК бонус коллекции",ЗАЩ:"ЗАЩ бонус коллекции",HP:"HP бонус коллекции"};
  const skinType=c=>["hero_skin","portrait_skin","costume_wp"].includes(c);
  function matches(s){
    const skin=s.items.some(id=>skinType(byId.get(typeof id==="string"?id:id.ref)?.category));
    return !state.stat || s.stat===state.stat || state.stat===(skin?"skins":"gear");
  }
  const close10='<form method="dialog"><button aria-label="Закрыть">×</button></form>';
  function show10(body,cls,title){
    dialog.className="panel10 "+cls;
    dialog.setAttribute("aria-label",title);
    dialog.innerHTML=close10+body;
    if(!dialog.open)dialog.showModal();
  }
  function guide10(mode){
    const c=categories.find(c=>c.id===state.category);
    let title="Помощь";
    let body;
    if(mode==="intro")body=`<h3>Знания</h3>Здесь можно проверить записи всех героев и предметов в игре. Награды можно получать каждый раз, когда вы собираете новых героев и предметы.
      <h3>Знания о героях</h3>Здесь можно посмотреть основной профиль и способности героев, иллюстрации и голоса, историю и место в игре. Улучшая героев, вы получаете награды и бонусы, которые применяются ко всем героям.
      <h3>Знания об объектах</h3>Вы получаете вознаграждение за приобретение знаний, когда приобретаете новый предмет.
      <h3>Список коллекций</h3>Когда вы приобретаете все предметы в коллекции, вы получаете способность коллекции. Бонусы складываются и применяются ко всем героям.
      <h3>Новости</h3>Здесь можно следить за обновлениями игры, а также прочитать новые комиксы «Кантерберийских Хроник».
      <h3>Лор</h3>Здесь собраны все основные и дополнительные истории.`;
    else if(mode==="item-help")body=`<h3>Знание предмета</h3>При приобретении нового предмета вы будете получать награды за получение знаний.
      ${[1,2,3,4,5,6].map(n=>`<div>${"☆".repeat(n)}　Оценка　<b>💎 ${n*10}</b></div>`).join("")}
      <h3>Список Коллекции</h3>Можно заработать бонусы коллекций, если собрать все предметы из коллекции.<br>Полученные бонусы накапливаются и применяются ко всем героям.<br>Уровни предметов, которые не достигли необходимого уровня, будут отмечены красным.<br>Вы можете проверить свой прогресс, нажав кнопку «Получить».`;
    else {
      const entries=items.filter(it=>(it.listCategory??it.category)===c.id);
      const owned=entries.filter(it=>it.owned!==false).length;
      title="Уровень Знаний "+c.name;
      body=`<h3>Повысить рейтинг знаний.</h3>Когда вы получаете или повышаете уровень предмета, вы можете зарабатывать Очки Знаний.<br>По мере увеличения уровня знаний бонус стата улучшается.
      <div class="knowledge-current">${badge37(c)}
        <div>${esc(c.name)}　<b>${owned}/${entries.length}</b><br>${esc(c.bonus||"")}</div>
        <div class="knowledge-grade">Ур. ${esc(c.level??100)}　<strong>${esc(c.grade||"Космос")}</strong></div>
      </div>
      ${["Новичок","Ученик","Эксперт","Мастер","Супер Мастер","Легенда","Миф","Космос"].map((t,i)=>`<section class="knowledge-row">${badge37(c,i)}<div>Ур. ${i*10}–${i===7?"":i*10+9} <strong>${t}</strong></div></section>`).join("")}`;
    }
    show10(`<article><header>${esc(title)}</header><div class="libscroll">${body}</div></article>`,mode==="rank-help"?"reference10 knowledge-help":"reference10",title);
  }
  function dress10(box,it,kind){
    const a=it.attachment;
    const owner=content.wearers[a?.owner];
    const src=owner?.model||it.model;
    const settings=a?{helmet:owner?.helmet,mask:owner?.mask,baseline:box.classList.contains("doll10")?.8:.71,...a}:
      {loop:it.loop,skin:it.skin,mounts:[]};
    if(!src){
      if(box.classList.contains("gear-stage41"))box.insertAdjacentHTML("beforeend",'<img class="static10" src="'+esc(source(it))+'" alt="">');
      return;
    }
    if(kind){
      let img=box.querySelector(".held");
      if(!img){img=document.createElement("img");img.className="held";box.append(img)}
      img.src=source(it);
    }
    settings.camera=box.classList.contains("doll10")?heroFrame40.stage:heroFrame40.equipment;
    settings.normalize=false;
    GTStage.dress(box,src,settings).catch(error=>{
      console.warn("Модель",src,error);
      box.insertAdjacentHTML("beforeend",'<img class="static10" src="'+esc(source(it))+'" alt="">');
    });
  }
  async function costumeView(box,item){
    const fallback=()=>{box.insertAdjacentHTML("beforeend",'<img class="static10" src="'+esc(source(item))+'" alt="">');};
    try{
      const data=item;
      if(!box.isConnected||!dialog.open)return;
      if(!data.model){fallback();return}
      const src=data.model.startsWith("./")?item.path+data.model.slice(2):data.model;
      await GTStage.dress(box,src,{loop:data.loop||"idle_side",tracks:data.tracks,skin:data.skin,
        camera:heroFrame40.stage,mounts:[]});
    }catch(err){
      console.warn("Не удалось открыть чиби",item.path,err);
      fallback();
    }
  }
  const merchLabels = new Map([
    [1, "Нормальный Товар"],
    [2, "Редкий Товар"],
    [3, "Уникальный Товар"]
  ]);
  const relicLabels=["","Нормальный","Редкий","Уникальный","Легендарный","Эпичный"];
  function relicSection(section){
    const [title,legacyHint]=(section.title||"").split(/\s*　\s*|\s+(?=Улучшить способности)/);
    const hint=section.hint||legacyHint;
    const sub=title==="Подопция";
    const lines=section.lines.map(raw=>{
      const text=esc(raw);
      if(title==="Базовая опция" || (sub && /^Множитель критич/.test(text)))
        return text.replace(/[+−-]?\d+(?:[.,]\d+)?%/g,"<em>$&</em>");
      if(!sub)return text;
      return text.replace(/[+−-]?\d+(?:[.,]\d+)?%|\d+$/g,'<span class="relic-number">$&</span>');
    });
    return `<section class="relic-options">${title?`<h4><span>${esc(title)}</span>${hint?`<span>${esc(hint)}</span>`:""}</h4>`:""}<div class="${sub?"relic-sub":""}">${lines.join("<br>")}</div></section>`;
  }
  function special10(it,idx=0){
    const c=it.category,name=esc(it.name);
    const category=id=>id==="game_icon"?"Иконка игры":esc(categories.find(x=>x.id===id)?.name||"");
    const ornament='<span class="costume-pattern42" aria-hidden="true"></span>';
    const pic=f=>`<img src="${esc(it.path+f)}" alt="">`;
    if(skinType(c)){
      const wp=c==="costume_wp";
      const label=it.typeLabel??it.type??(c==="portrait_skin"?"Специальный костюм":null);
      const caption=label==null?category(c):esc(String(label).trim());
      const model=`<div class="doll10 costume-stage hero-stage40${wp?" gear-stage41":""}">${ornament}</div>`;
      const kindKey=wp?String(it.kind??"").trim().toLowerCase():"";
      const kind=wp?categories.find(row=>row.view==="weapon" && row.id.toLowerCase()===kindKey):null;
      const users=wp?[{name:kind?.name||(kindKey?"Неизвестный тип оружия — "+kindKey:"Укажи тип оружия в kind"),kindIcon:kind?.icon}]:(it.wearers||[]).map(id=>{
        const card=GTKnowledge.find(h=>h.id===id)||GTKnowledge.find(h=>h.id===id.replace(/_[1-6]$/,""));
        if(!card)return {...content.wearers[id],id:null};
        const stars=card.stars||3;
        return {id:card.id,stars,name:card.name,face:card["character-icon"],
          role:card.rarityLabel||(["","Обычный Герой","Редкий Герой","Уникальный Герой"][stars]||"Герой")};
      });
      function wearer(u){
        if(wp)return `<section class="kind44">${u.kindIcon?`<img src="${esc(u.kindIcon)}" alt="">`:""}<span>${esc(u.name)}</span></section>`;
        if(!u.id)return `<section>${u.face?`<img class="face10" src="${esc(u.face)}" alt="">`:""}${esc(u.name)}<br><small>${esc(u.role||"")}</small></section>`;
        return `<button class="wearer12" data-person="${esc(u.id)}">
          <span class="face10 mini"><img src="${esc(u.face)}" alt=""><canvas data-person="${esc(u.id)}" data-skin="${u.stars}"></canvas><b aria-label="${u.stars} ★">${'<i></i>'.repeat(u.stars)}</b></span>
          <span>${esc(u.name)}<br><small>${esc(u.role)}</small></span></button>`;
      }
      show10(`<article><header>Инфо о костюме</header><div class="costbody"><div class="stage10">${model}
        ${it.art?'<button data-switch aria-label="Сменить вид"><img src="media/ui/ic_item_change_00.png" alt="" style="display:block;width:1em;height:1.2em;object-fit:contain;pointer-events:none"></button>':""}<p>${name}${caption?`<br><small>${caption}</small>`:""}</p></div>
        <aside class="${wp?'gear-users44':'costume-users'}"><header>${wp?"Надетая экипировка":"Используемые герои"}</header>${users.map(wearer).join("")}</aside></div></article>`,"cost10","Инфо о костюме");
      // В catalog.css сокращённое свойство font задаёт Arial для заголовка и карточек.
      for(const label of dialog.querySelectorAll(".costume-users :is(header,.wearer12,section,small)")){
        label.style.fontFamily = "Title, sans-serif";
      }
      for(const link of dialog.querySelectorAll("button[data-person]")){
        link.onclick=()=>{fromHero=true;dialog.close();openHero(link.dataset.person)};
      }
      // Сохраняем карточки героев и их canvas на всё время просмотра.
      GTStage.mount(dialog,{chibi:{}},null,loadHero);
      const box=dialog.querySelector(".doll10");
      if(wp)dress10(box,it,kind?.id||it.kind);else costumeView(box,it);
      const toggle=dialog.querySelector("[data-switch]");
      if(toggle){
        const stage=dialog.querySelector(".stage10");
        let gallery=null, wantArt=false, ready=false;
        function syncView(){
          const visible=wantArt && ready;
          stage.classList.toggle("art10",visible);
          box.style.visibility=visible?"hidden":"";
          gallery.style.visibility=visible?"":"hidden";
          toggle.setAttribute("aria-pressed",String(visible));
        }
        toggle.setAttribute("aria-pressed","false");
        toggle.onclick=async()=>{
          wantArt=!wantArt;
          if(gallery){syncView();return}
          // Размер нужен для Spine до показа первого кадра.
          gallery=document.createElement("div");
          gallery.className="live-art live-gallery";
          gallery.style.cssText="position:absolute;inset:0;width:100%;height:100%;aspect-ratio:auto;visibility:hidden";
          if(it.bg)gallery.style.backgroundImage='url("'+it.bg+'")';
          stage.prepend(gallery);
          await GTStage.mount(dialog,{chibi:{}},{
            src:it.art,loop:it.artLoop||"idle",
            galleryCamera:it.galleryCamera
          },loadHero);
          if(!dialog.open||!gallery.isConnected)return;
          if(!gallery.querySelector("canvas")){
            gallery.remove();
            gallery=null;
            wantArt=false;
            return;
          }
          requestAnimationFrame(()=>{
            if(!dialog.open||!gallery.isConnected)return;
            ready=true;
            syncView();
          });
        };
      }
      return;
    }
    const gem=c==="jewel",merch=c==="merch",acc=c==="acc";
    const title=gem?"Информация о драгоценности":merch?"Информация о товаре":"Инфо о экипировке";
    const subtitle=gem?"Класс "+it.grade:
      merch?(merchLabels.get(Number(it.rarity))??"Товар"):
      c==="relic"?((relicLabels[it.rarity??it.rank]||"")+" Реликвия").trim():category(c);
    const tabs=(it.levels||[]).map(l=>l.level);
    const currentLevel=it.levels?.[idx];
    const defense=currentLevel?.defense;
    const sections=currentLevel?.sections||it.sections||[];
    const values=merch
      ? /[+−-]?\d+(?:[.,]\d+)?[ \u00a0\u202f]?%|(?<![\d.,])[−-]0,[234](?!\d|[.,]\d)/g
      : /\+\d+(?:,\d+)?%/g;
    const line=t=>esc(t).replace(values,"<em>$&</em>");
    const body=gem&&it.resistance!=null?"Мистическое сопротивление "+esc(String(it.resistance)):
      c==="relic"&&sections.length?sections.map(relicSection).join(""):
      sections.length?sections.map(s=>(s.title?`<h4>${merch?line(s.title):esc(s.title)}</h4>`:"")+s.lines.map(line).join("<br>")).join(""):
      line(it.options||it.description||"").replaceAll("\n","<br>");
    show10(`${gem?"":`<article><header>Пред. просмотр</header><div class="display10">${pic(it.icon)}<img src="media/ui/base.webp" alt="">${ornament}</div></article>`}
    <article><header>${title}</header><section class="summary10">${tile(it,tabs[idx]||it.grade)}<div>${name}<br><small>${subtitle}</small>${defense?`<h2>${defense} <small>ЗАЩ</small></h2>`:""}</div></section>
    ${tabs.length?`<nav>${tabs.map((n,i)=>`<button data-index="${i}" class="${i===idx?"on":""}">Ур. ${n}</button>`).join("")}</nav>`:""}
    <div class="libscroll">${body}</div>${acc||c==="relic"?"<footer>Опции показаны как их достижимое макс. значение.</footer>":""}</article>`,gem?"gem10":"pair10",title);
    dialog.querySelectorAll("[data-index]").forEach(b=>b.onclick=()=>special10(it,+b.dataset.index));
  }
  function collection() {
    const totals = { ATK: 0, ЗАЩ: 0, HP: 0 },
      done = sets.filter(completed);
    for (const s of done) totals[s.stat] += Math.round(100 * s.bonus);
    const visible = sets.filter(matches);
    return [
      `<div class="libscroll set-list">${visible.map((s) => `<article><h4>${esc(s.title)}<b>Увл. ${s.stat}　${pct(Math.round(s.bonus * 100))}</b></h4><section>${s.items.map((part,index) => partCard(s,part,index)).join("")}<strong>${completed(s) ? "Завершено" : "В процессе"}</strong></section></article>`).join("") || "<p>Нет коллекций по этому фильтру</p>"}</div>
   <footer style="justify-content:flex-end"><details class="filter10"><summary class="filter"><span>☰</span>${filters[state.stat]}<img src="assets/ui/ic_filter_00.png" alt=""></summary><div>${Object.keys(filters).map(k=>button(filters[k],"filter10:"+(k||"all"),state.stat===k?"on":"")).join("")}</div></details></footer>`,
      `<aside class="totals"><h2>Бонус коллекции</h2>${done.length}/${sets.length}<div>${Object.entries(
        totals,
      )
        .map(([k, v]) => `<p>◆ Увл. ${k}<b>${pct(v)}</b></p>`)
        .join(
          "",
        )}</div><p>Бонус коллекции применен ко всем Героям.</p></aside>`,
    ];
  }
  const cardTypes = new Map([
    ["atk","АТК"],["crit","Крит. удар"],["def","ЗАЩ"],["hp","HP"],["heal","Лечение"],
    ["kill_a_atk","АТК увеличивается при убийстве (A)"],
    ["kill_b_weapon_regen","Время регенерации навыков оружия уменьшается при убийстве (B)"],
    ["kill_c_hp","HP лечит при убийстве (C)"],["kill_d_shield","Щит увеличивает при убийстве (D)"],
    ["battle_start","На начале Битвы"],["negation","Отрицание"],
    ["skill_damage","Урон навыка"],["element_atk","АТК элемента"]
  ]);
  const chosen={card:"",hero_skin:"",costume_wp:""};
  function weaponKind(it){
    const parts=it.path.split("/");
    return parts.length===5 && parts[1]==="costume_wp"?parts[2]:String(it.kind||"").trim().toLowerCase();
  }
  function effect(it){
    const folder=it.path.split("/");
    const key=it.card_filter || (folder.length===5 && folder[2]);
    if(cardTypes.has(key))return key;
    // Карты вне групп можно также распознать по тексту эффекта.
    const text=[it.options,it.description,...(it.sections||[]).flatMap(s=>s.lines||[])].filter(Boolean).join(" ").toLowerCase();
    if(/убийств|уничтожени/.test(text)){
      if(/регенерац|перезаряд/.test(text))return "kill_b_weapon_regen";
      if(/щит/.test(text))return "kill_d_shield";
      if(/hp|леч|здоров/.test(text))return "kill_c_hp";
      if(/атк|atk|атак/.test(text))return "kill_a_atk";
    }
    if(/начал[еа] (битвы|боя)|старт[ае] боя/.test(text))return "battle_start";
    if(/отрицани|невосприим|иммунитет/.test(text))return "negation";
    if(/урон навыка/.test(text))return "skill_damage";
    if(/элемент|стихи|огня|воды|земли|света|тьмы|базов/.test(text))return "element_atk";
    if(/крит/.test(text))return "crit";
    if(/лечени|исцел/.test(text))return "heal";
    if(/защ/.test(text))return "def";
    if(/hp|здоров/.test(text))return "hp";
    if(/атк|atk|атак/.test(text))return "atk";
    return "";
  }
  const owners=it=>(it.wearers||[]).map(id=>content.skinOwners.get(id)?.key||id);
  function itemFilter(category,list){
    if(!Object.hasOwn(chosen,category))return "";
    const options=category==="card"?cardTypes:
      category==="costume_wp"?new Map(categories.filter(c=>c.view==="weapon").map(c=>[c.id,c.name])):new Map(
      [...new Set(list.flatMap(owners))].map(id=>[id,content.skinOwners.get(id)?.name||id])
        .sort((a,b)=>a[1].localeCompare(b[1],"ru")));
    if(!options.has(chosen[category]))chosen[category]="";
    const selected=chosen[category];
    return `<footer class="item-filters"><details class="filter-wrap">
      <summary class="filter"><span>☰</span><span>${esc(options.get(selected)||"Все")}</span><img src="assets/ui/ic_filter_00.png" alt="Фильтр"></summary>
      <div class="filter-menu libscroll">${[["","Все"],...options].map(([key,label])=>
        button((category==="costume_wp"&&key?`<img class="kind-icon" src="${esc(categories.find(c=>c.id===key).icon)}" alt="">`:"")+esc(label),"item-filter:"+key,key===selected?"selected":"",`aria-pressed="${key===selected}"`)).join("")}</div>
    </details></footer>`;
  }
  document.addEventListener("click",event=>{
    const menu=app.querySelector(".item-filters details[open]");
    if(menu&&!menu.contains(event.target))menu.open=false;
  });
  document.addEventListener("keydown",event=>{
    if(event.key!=="Escape")return;
    const menu=app.querySelector(".item-filters details[open]");
    if(menu){menu.open=false;menu.querySelector("summary").focus()}
  });
  function grid() {
    const key=chosen[state.category];
    return (
      items
        .filter(i => (i.listCategory??i.category) === state.category)
        .filter(i=>!key || (state.category==="card"?effect(i)===key:state.category==="costume_wp"?weaponKind(i)===key:owners(i).includes(key)))
        .sort(
          (a, b) => state.category==="relic"
            ? (a.groupPriority??a.priority??10)-(b.groupPriority??b.priority??10) ||
              a.path.localeCompare(b.path) || (b.rank??b.rarity)-(a.rank??a.rarity)
            : Math.min(5,b.baseRarity??b.rarity??0)-Math.min(5,a.baseRarity??a.rarity??0) ||
            (a.priority ?? 10) - (b.priority ?? 10) ||
            (b.rank || 0) - (a.rank || 0),
        )
        .map((i) => card(i,undefined,true))
        .join("") || "<p>Нет предметов</p>"
    );
  }
  function categoryEmblem(value) {
    const key=String(value ?? "").trim();
    if (/^0?[0-7]$/.test(key)) return "media/ui/ic_collection_rank_0"+Number(key)+".png";
    if (/^[0-9]+$/.test(key) || !key || typeof value!=="string") return "media/ui/ic_collection_rank_07.png";
    return key.includes("/") ? key : "media/ui/"+key;
  }
  function categoryIcon(c){
    return c.id==="portrait_skin" && c.icon==="media/ui/ic_wp_costume_s_00.png"
      ? "media/ui/ic_wp_special_costume_00.png" : c.icon;
  }
  // Смещение рамки относительно центра знака с учётом тени и короны.

  function badge37(cat,emblem=cat.emblem){
    const frame=categoryEmblem(emblem);
    const index=frame.match(/(?:^|\/)ic_collection_rank_0([0-7])\.png$/)?.[1];
    const [width,offset]=[
      [82,3],[112,3],[84,1.5],[116,-2],[116,7.5],[116,-3],[116,3],[123,-3]
    ][index]||[123,0];
    return `<span class="badge37" aria-hidden="true" style="--frame-size:${width/123*100}%;--frame-y:${offset/110*100}%"><img src="${esc(frame)}" alt=""><img src="${esc(categoryIcon(cat))}" alt=""></span>`;
  }
  function library() {
    state.category ??= categories[0].id;
    const cat = categories.find((c) => c.id === state.category),
      list = items.filter((i) => (i.listCategory??i.category) === cat.id),
      noRank = cat.id==="unlisted" || cat.id==="game_icon",
      filterBar = itemFilter(cat.id,list),
      n = list.filter((i) => i.owned !== false).length;
    const [body, side] = state.collection
      ? collection()
      : [
          `<div class="summary8">${noRank?"":button("?","rank-help","help rank10")}${badge37(cat)}<div><h2>${esc(cat.name)} <small>${n}/${list.length}</small></h2><span>${esc(cat.bonus || "")}</span>${noRank?"":`<div class="progress9">Ур. ${cat.level ?? 100}　${cat.grade || "Космос"}<b>${cat.percent ?? 100}%</b><progress value="${cat.percent ?? 100}" max="100"></progress></div>`}</div></div><div class="libscroll item-grid">${grid()}</div>${filterBar}`,
          `<aside class="libscroll category8 category-list37">${categories.map((c) => button(`<img src="${esc(categoryIcon(c))}" alt=""><span>${esc(c.name)}</span>`, "category:" + c.id, cat === c ? "on" : "")).join("")}</aside>`,
        ];
    return (
      header("Знание предмета") +
      `<div class="library8"><section><nav>${button("Предмет", "items", !state.collection ? "on" : "")}${button("Коллекция", "sets", state.collection ? "on" : "")}</nav>${body}</section>${side}</div>`
    );
  }
  // Only paired formatting tags are interpreted. All author text stays escaped.
  function newsText(value) {
    const input=String(value??"");
    const rules={
      b:"font-weight:700", i:"font-style:italic", u:"text-decoration:underline",
      mark:"background:#ffdb70;color:#17243a;border-radius:0.15em",
      big:"font-size:1.25em", small:"font-size:0.85em"
    };
    const tags=/\[(\/)?(b|i|u|mark|big|small|size|color)(?:=([^\]\r\n]*))?\]/gi;
    const out=[], stack=[];
    let cursor=0;
    for(const m of input.matchAll(tags)){
      const [raw,close,key,arg]=m, name=key.toLowerCase();
      out.push(esc(input.slice(cursor,m.index)));
      cursor=m.index+raw.length;
      const top=stack[stack.length-1];
      if(close && arg===undefined && top?.name===name){
        stack.pop();
        out[top.index]='<span style="'+top.style+'">';
        out.push('</span>');
        continue;
      }
      let style=arg===undefined ? rules[name] : null;
      if(name==='size' && /^\d{2}$/.test(arg) && +arg>=10 && +arg<=48)style='font-size:'+arg+'px';
      if(name==='color' && /^#[0-9a-f]{6}$/i.test(arg))style='color:'+arg;
      if(!close && style)stack.push({name,index:out.length,style});
      out.push(esc(raw));
    }
    out.push(esc(input.slice(cursor)));
    return out.join("");
  }
  function comicPin(){
    queueMicrotask(async()=>{
      const pin=app.querySelector(".comic-pin");
      if(!pin)return;
      try{
        const comics=await import("./comics.js?v=51");
        if(pin.isConnected)comics.mount(pin,light);
      }catch(error){
        console.warn(error);
        pin.querySelector("small").textContent="Не удалось загрузить список";
      }
    });
    return `<section class="comic-pin"><button type="button" class="post8 comic-head" disabled aria-expanded="false" aria-controls="comic-list">
      <span class="comic-icon" aria-hidden="true"></span>
      <span><b>Кантерберийские Хроники</b><small>Загрузка списка…</small></span>
      <span class="comic-fixed"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M14 2l8 8-2 2-1-1-5 5v3l-5-4-7 7 6-8-4-4h4l5-5-1-1Z"/></svg>Закреплено</span>
      <em aria-hidden="true">›</em></button>
      <div id="comic-list" class="libscroll" hidden></div></section>`;
  }
  function feed() {
    const n = news.find((n) => n.id === state.post);
    const start = header("Новости Loli Group");
    if (!n)
      return (
        start +
        `<section class="feed8 libscroll">${comicPin()}${news.map((p) => button(`${p.cover ? `<span class="preview8 portrait"><img loading="lazy" decoding="async" style="width:${Number(p.crop?.zoom)||100}%;left:${Number(p.crop?.left)||0}%;top:${Number(p.crop?.top)||0}%" src="${esc(p.path + p.cover)}" alt=""></span>` : ""}<span><b>${newsText(p.title)}</b><small>${newsText(p.subtitle || "")}</small></span><em>›</em>`, "post:" + p.id, GTNews.fresh(p.order)?"post8 fresh-news":"post8")).join("")}</section>`
      );
    return (
      start +
      `<section class="feed8 libscroll reading8"><h2>${newsText(n.title)}</h2>${n.blocks.map((block, j) => `<article><small>Loli Group GT</small><p>${newsText(block.text || "")}</p><div>${(block.images || []).map((f, k) => button(`<img loading="lazy" decoding="async" src="${esc(n.path + f)}" alt="Иллюстрация ${k + 1}">`, "zoom:" + j + ":" + k)).join("")}</div></article>`).join("")}</section>`
    );
  }
  let current,
    position,
    fromHero,
    revision = 0;
  function weaponLines(it,level){
    const text=(level?.options||it.options||it.description||"").replace("{defense}",level?.defense||"");
    if(!it.signature)return esc(text);
    const lines=text.split("\n");
    return lines.map(line=>{
      if(line.startsWith("["))return '<span style="color:#bec4d4">'+esc(line)+'</span>';
      return esc(line).replace(/^(HP|ЗАЩ(?= +\+)|Скорость восстановления навыка|Урон навыка) /,'<span style="color:#9fdfff">$1</span> ');
    }).join("\n");
  }
  function weaponFooter(it){
    return '<b>'+(it.owned===false?"Не получено":"Получено")+'</b>';
  }
  function drawItem() {
    const it = current,
      level = it.levels?.[position],
      cat = categories.find((c) => c.id === it.category);
    const variants = it.variants || [],
      myth = it.rank === 6;
    dialog.querySelector(".item-data").innerHTML =
      `<div class="item-head">${tile(it, level?.level,!!level?.split)}<div><h2>${esc(it.name)}</h2><span>${esc(it.type || cat.name)}</span><h2>${level?.dps ? esc(level.dps) + " <small>"+(it.category==="shield"?"ЗАЩ":"DPS")+"</small>" : ""}</h2></div>${variants.length > 1 ? `<button id="evolve8" class="${myth ? "on" : ""}" aria-pressed="${myth}">Эволюция 6 ранга</button>` : ""}</div>
    ${level ? `<nav>${it.levels.map((l, i) => `<button data-pos="${i}" class="${position === i ? "on" : ""}">${l.split ? "Разделение" : "Ур. " + l.level}</button>`).join("")}</nav>` : ""}
    <div class="options8 libscroll">${level||it.options||it.description?"<h4>Опции</h4>":""}<p>${it.signature&&level?.attack?.startsWith("Тьма ATK")?'<span style="color:#cc9fea">Тьма ATK</span>'+esc(level.attack.slice(8)):"<b>"+esc(level?.attack || "")+"</b>"}\n${weaponLines(it,level)}${level?.split ? "\n" + esc(it.extra || "") : ""}</p>${(level?.sub||it.sub) ? `<h4>Подопции <small>${esc(it.subRange||"")}</small></h4><p>${it.signature?esc(level?.sub||it.sub).replace(/^(ЗАЩ|Скорость восстановления навыка) /,'<span style="color:#9fdfff">$1</span> '):esc(level?.sub||it.sub)}</p>` : it.noSub?"<h4>Подопции</h4><p>Нет подопций</p>":""}</div><footer>${level ? "Опции показаны как их достижимое макс. значение." : ""} ${weaponFooter(it)}</footer>`;
    dialog.querySelector(".held").src = source(it);
    const holder=dialog.querySelector(".model8");
    holder.classList.toggle("framed",!!it.preframed);
    
    const desc = dialog.querySelector(".weapon-skill");
    const effect = level?.preview || (fromHero && it.abilityPreview) || it.preview;
    if(it.noSkill){desc.hidden=false;desc.textContent="Нет навыка";return}
    desc.hidden = !it.skill || !effect;
    desc.innerHTML =
      it.skill && effect
        ? `${it.status==="down"?'<span class="air8" role="img" aria-label="Сбит" style="background:url(media/ui/combo_ic_down_00.png) center/55% auto no-repeat,url(media/ui/frame_hexa_skill_combo_down_00.png) center/100% 100% no-repeat"></span>':'<span class="air8"></span>'}<b>${esc(it.skill)} Ур.${effect.level}</b><p>ATK: DPS <strong>${effect.power}%</strong><br>Время восстановления: ${esc(effect.cooldown)} сек</p><p>${it.status==="down"?esc(it.effect).replace(/сбит(?=\.?$)/,'<span style="color:#ffda6b">сбит</span>'):esc(it.effect)}</p>`
        : "";
  }
  let activeProfile,activeSkin,activeHero;
  async function inspect(id, profile = null, skin = null, heroId = null, tab = null) {
    const token = ++revision;
    let it=byId.get(id);
    if(!it || listOnly(it))return;
    try{const fresh=await projectFiles.item(id);
      if(token!==revision)return;

      if(listOnly(fresh))return;
      it=fresh;
    }catch(error){
      if(token!==revision)return;
      console.warn(error);
      show10("<article><header>Ошибка чтения</header><p>"+esc(error.message)+"</p></article>","reference10","Ошибка чтения");
      return;
    }
    activeProfile=profile;activeSkin=skin;activeHero=heroId;
    current = it;
    dialog.dataset.file=it.path+"item.json";
    fromHero = !!profile;
    if(categories.find(x=>x.id===it.category)?.view!=="weapon")return special10(it);
    const targetLevel = fromHero ? (Number(it.rank) === 6 ? 135 : 115) : 1;
    const levels = it.levels || [];
    const start = levels.findIndex(row => !row.split && Number(row.level) === targetLevel);
    position = tab ?? (start >= 0 ? start : Math.max(0, levels.findIndex(row => !row.split && Number(row.level) === 1)));
    dialog.className="large8";
    dialog.setAttribute("aria-label",it.name);
    dialog.innerHTML =
      '<form method="dialog"><button aria-label="Закрыть">×</button></form><div class="preview-weapon"><div class="model8"><img class="held" alt=""></div><section class="weapon-skill"></section></div><section class="item-data"></section>';
    drawItem();
    dialog.querySelector(".model8").classList.toggle("equipped", !!it.pose);
    dialog.showModal();
    const box=dialog.querySelector(".model8");
    if(it.pose){
      if(!profile&&it.hero)profile=(await loadHero(it.hero))?.profile;
      if(!profile||token!==revision||!dialog.open)return;
      const pose={...it.pose,...it.pose.byHero?.[heroId||it.hero]};
      // При эволюции сохраняем этап из способностей. В каталоге скин задаёт предмет.
      const stage=(fromHero ? skin : null) ?? it.previewSkin ?? pose.previewSkin ?? 5;
      const settings={...pose,...pose.bySkin?.[stage],camera:heroFrame40.equipment,normalize:false};
      settings.weaponCategory=it.category;
      settings.gauntletPair=it.category==="gauntlet" && settings.mounts?.length===2;
      await GTStage.preview(box,profile,stage,settings);
    }else if(it.attachment){
      box.querySelector(".held").hidden=true;
      dress10(box,it,it.category);
    }
  }
  document.addEventListener("keydown",e=>{
    if(e.key!=="F2"||!dialog.open||!dialog.dataset.file)return;
    e.preventDefault();
    window.open(dialog.dataset.file,"_blank","noopener");
  });
  dialog.onclose = () => {
    delete dialog.dataset.file;
    revision++;
    if (!fromHero) window.GTStage?.mount(app, null, null);
  };
  dialog.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.id === "evolve8") {
      current = byId.get(current.variants.find((id) => id !== current.id));
      position = Math.min(
        position,
        Math.max(0, (current.levels?.length || 1) - 1),
      );
      inspect(current.id, activeProfile, activeSkin, activeHero, position);
    }
    if (b.dataset.pos !== undefined) {
      position = Number(b.dataset.pos);
      drawItem();
    }
  };
  app.addEventListener("change", (e) => {
    if (e.target.id === "statfilter") {
      state.stat = e.target.value;
      app.innerHTML = library();
    }
  });
  function route(action, value, el) {
    switch (action) {
      case "intro": case "item-help": case "rank-help":guide10(action);return true;
      case "filter10":state.stat=value==="all"?"":value;return "items";
      case "news":
        state.post = null;
        return "news";
      case "post":
        state.post = value;
        return "news";
      case "part": {
        const [id,index]=value.split(":"),s=sets.find(s=>s.id===id);
        light.querySelector("img").src=s.path+s.items[index].icon;
        light.showModal();
        return true;
      }
      case "zoom": {
        const [j, k] = value.split(":"),
          n = news.find((n) => n.id === state.post);
        light.querySelector("img").src = n.path + n.blocks[j].images[k];
        light.showModal();
        return true;
      }
      case "items":
        state.collection = false;
        return "items";
      case "sets":
        state.collection = true;
        return "items";
      case "item-filter":
        if(Object.hasOwn(chosen,state.category))chosen[state.category]=value;
        return "items";
      case "category":
        state.category = value;

        return "items";
      case "inspect":
        inspect(value);
        return true;
    }
  }
  return {
    flags,
    route,
    inspect,
    feed,
    library,
    back() {
      if (state.post) {
        state.post = null;
        return "news";
      }
      return "home";
    },
  };
};
