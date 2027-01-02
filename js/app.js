window.registerHero = function (script, hero) {
  const folder = new URL(".", script.src);
  const id = folder.pathname.split("/").at(-2);
  const resolve = (path) => new URL(path, folder).href;
  const p = hero.profile;
  if (hero.ability?.itemIds) {
    hero.ability.weaponIcons = hero.ability.itemIds.map((id) => {
      const item = content.items.find((it) => it.id === id);
      return item ? new URL(item.path + item.icon, document.baseURI).href : "";
    });
  }
  if (hero.ability?.weaponIcons)
    hero.ability.weaponIcons = hero.ability.weaponIcons.map(resolve);
  for (const key of Object.keys(p))
    if ((key.endsWith("-icon") || key === "preview") && p[key])
      p[key] = resolve(p[key]);
  for (const cfg of [p.chibi?.base, ...Object.values(p.chibi?.variants || {})])
    if (cfg) cfg.src = resolve(cfg.src);
  for (const v of hero.illustrations) {
    v.ready=!!(v.animated && v.rig?.src && v.rig.loop && v.rig.background && v.image);
    v.image = resolve(v.image);
    if (v.fullImage) v.fullImage = resolve(v.fullImage);
    if (v.rig) {
      v.rig.src = resolve(v.rig.src);
      v.rig.background = resolve(v.rig.background);
    }
    for (const phrase of hero[v.phrases] || [])
      if (phrase.waf) phrase.waf = resolve(phrase.waf);
  }
  hero.id = id;
  window.GTCharacters[id] = hero;
};
// Данные героев находятся в hero.json.
projectFiles.ready.then(() => {
  "use strict";
  const voice = new Audio();
  let selectedVoice="en";
  try { selectedVoice=localStorage.getItem("galleryVoice") || "en"; } catch {}
  function actor(h,v) {
    return v?.actors?.[selectedVoice] || h.actors?.[selectedVoice] || v?.voice || h.profile["voice-actor"];
  }
  function voiceLanguage(h) {
    return h.voices?.[selectedVoice] ? selectedVoice : "en";
  }
  function hasVoice(line, lang) {
    return !!line?.waf && (!line.justJa || lang === "ja") && (!line.justENG || lang === "en");
  }
  function voiceTabs(h) {
    const choices=Object.entries(h.voices || {});
    if(choices.length<2) return "";
    return '<nav class="voice-tabs" aria-label="Озвучка">'+choices.map(([code,label])=> {
      const active=code===voiceLanguage(h);
      return button(esc(label),"voice:"+code,active?"on":"",`aria-pressed="${active}"`);
    }).join("")+'</nav>';
  }
  function speak() {
    voice.pause();
    const h=hero(), line=h[currentIllust().phrases]?.[state.phrase];
    const lang=voiceLanguage(h);
    if(!hasVoice(line,lang)) {
      state.phrase=null;
      return;
    }
    const file=new URL(line.waf);
    if(lang!=="en") file.pathname=file.pathname.replace(/\/([^/]+)$/, "/"+lang+"/$1");
    voice.src=file.href;
    voice.play().catch(err=>{ if(err.name!=="AbortError") toast("Аудиофайл недоступен"); });
  }
  mixVoice(voice);
  const app = document.querySelector("#app");
  const catalog = window.GTKnowledge;
  const db = window.GTCharacters;
  const state = {
    page: "home",
    hero:
      catalog.find((h) => h.dataFile || db[h.id])?.id || Object.keys(db)[0],
    tab: "profile",
    element: "Все герои",
    max: false,
    variant: null,
    galleryMode: "choose",
    phrase: null,
    mode: "normal",
    stage: 0,
    skill: null,
  };
  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const img = (path, cls = "", alt = "") =>
    `<img class="${cls}" src="${esc(path)}" alt="${esc(alt)}" draggable="false">`;
  const ui = (name, cls = "") => img(`assets/ui/${name}.png`, cls);
  const button = (label, action, cls = "", extra = "") =>
    `<button type="button" class="${cls}" data-action="${esc(action)}" ${extra}>${label}</button>`;
  const rankCard = h => catalog.find(c=>c.id===h.id) || h;
  function ranks(h){
    const c=rankCard(h), data=projectFiles.loadedHero(c.id);
    const p=h.profile||data?.profile||{}, skins=p.chibi?.skins||{};
    const base=Number(c.stars)||3;
    const available=Object.keys(skins).filter(k=>skins[k]).map(Number);
    if(skins.asc6)available.push(6);
    for(let n=1;n<=6;n++) if(p["chibi"+n+"-icon"])available.push(n);
    if(!available.length){
      for(const row of h.ability?.stages||data?.ability?.stages||[])available.push(Number(row.stars));
    }
    // A collab's sixth stage is always mythic, including legacy cards.
    const hasSix=c.myth===true || (c.collab && (Number(c.maxStars)===6||available.includes(6))) ||
      (c.myth==null && available.includes(6));
    const max=hasSix?6:Math.min(c.maxStars||5,5);
    const result=[];
    // У Рыцаря в профиле есть 1★, хотя карточка редкого героя начинается с 2★.
    const first=base===2 && available.includes(1)?1:base;
    for(let n=max;n>=first;n--){
      if(n===5 && c.ascension && skins.asc5 && !skins[5] && !p["chibi5-icon"]){
        result.push({n,skin:"asc5",asc:true});
        continue;
      }
      if(available.length && !available.includes(n) && !(n===6 && skins.asc6))continue;
      if(n===5 && c.ascension)result.push({n,skin:skins.asc5?"asc5":5,asc:true});
      result.push({n,skin:n===6&&skins.asc6?"asc6":n,asc:n===6&&c.ascension});
    }
    return result.map(rank=>({...rank,myth:rank.n===6}));
  }
  // В списке цвет показывает доступность мифа даже на начальном ранге.
  function mythAvailable(c){
    return c.myth===true || ((c.collab || c.myth==null) && ranks(c)[0]?.myth);
  }
  function upgradeBadge(c){
    if(!state.max)return "";
    const myth=mythAvailable(c);
    if(!myth&&!c.ascension)return "";
    const [icon,label]=myth?["ic_myth_01","Миф"]:["ic_ascent_01","Восхождение"];
    return `<span class="myth-badge" role="img" aria-label="${label}" title="${label}" style="background-image:url(media/ui/${icon}.png)"></span>`;
  }
  function stars(n,c,asc=false,showAvailableMyth=false){
    const base=Number(c.stars)||3;
    const myth=Number(n)===6 || showAvailableMyth;
    const color=c.collab?"purple":base===1?"orange":
      base===2?(asc||myth?"green":"blue"):myth?"red":"yellow";
    const sprite={orange:"bronze",blue:"silver",yellow:"gold",purple:"collab",green:"promote_silver",red:"myth_red"}[color];
    return `<span class="stars" data-color="${color}" aria-label="${n} ★">${ui("herostar_"+sprite+"_on").repeat(n)}</span>`;
  }
  function catalogStars(c){
    const top=ranks(c)[0], myth=!!mythAvailable(c);
    const count=state.max?(myth?6:top?.n||5):Number(c.stars)||3;
    return stars(count,c,c.ascension,myth);
  }
  const bar = (p) =>
    `<span class="progress-bar"><i style="width:${Math.max(0, Math.min(100, p))}%"></i></span>`;
  const hero = () => db[state.hero];
  const currentIllust = () =>
    hero().illustrations.find((i) => i.id === state.variant) ||
    hero().illustrations[0];
  const filters = [
    "Все герои",
    "Герои базового типа",
    "Герои огненного типа",
    "Герои водного типа",
    "Герои земного типа",
    "Герои светлого типа",
    "Герои тёмного типа",
  ];
  const elements = {
    "Герои базового типа": "Базовая",
    "Герои огненного типа": "Огонь",
    "Герои водного типа": "Вода",
    "Герои земного типа": "Земля",
    "Герои светлого типа": "Свет",
    "Герои тёмного типа": "Тьма",
  };
  function header(title) {
    return `<header class="top"><div class="titlebar">${state.page === "home" ? "" : button(ui("btn_back_arrow_00"), "back", "back", 'aria-label="Назад"')}<b>${esc(title)}</b>${["home","items"].includes(state.page) ? button("?", state.page==="home"?"intro":"item-help", "help") : ""}</div></header>`;
  }
  const lib = createLibrary({ app, header, esc, button, loadHero, openHero });
  const lore = createLore({app, header, esc, render});
  function home() {
    // Same card dimensions, ornament, colors and native artwork as V0.1.0.
    const cards = [
      {
        name: "Герой",
        icon: "ic_collection_book_00",
        action: "list",

        cls: "",
      },
      {
        name: "Предмет",
        icon: "ic_collection_book_01",
        action: "items",
        cls: "purple",
      },
      { name: "Новости", icon: "book_news.svg", action: "news", cls: "news" },
      { name: "Лор", icon: "book_lore.svg", action: "lore", cls: "lore" },
    ];
    return `${header("Знания")}<section class="home-cards">${cards.map((c) => button(`<h1>${c.name}</h1><div class="ornament">✦</div><strong class="${c.progress ? "" : "hidden-progress"}">${c.progress || "&nbsp;"}</strong><div class="book">${c.icon.endsWith(".svg") ? img("assets/ui/"+c.icon) : ui(c.icon)}</div>${c.action==="lore"?'<span class="lr-note"><i></i>Только горизонтально</span>':""}`, c.action, `knowledge-card ${c.cls}`, "")).join("")}</section>`;
  }
  const labels={
    "земля":"earth","поддержка":"support","тьма":"dark","свет":"light",
    "вода":"water","огонь":"fire","база":"basic","базовая":"basic","базовый":"basic",
    "дальний бой":"ranged","ближний бой":"melee","воин":"melee","танк":"tank","защитник":"tank"
  };
  const symbol=v=>Object.hasOwn(labels,String(v).trim().toLowerCase())?labels[String(v).trim().toLowerCase()]:null;
  function badge(label,custom){
    const id=symbol(label);
    if(!custom&&!id)return "";
    const role={support:"support",ranged:"sniper",melee:"warrior",tank:"tanker"}[id];
    const sprite=role?"ic_atk_type_"+role:"ic_attribute_"+({earth:"ground",basic:"no"}[id]||id);
    const src=custom||"media/ui/"+sprite+".png";
    return `<span role="img" aria-label="${esc(label)}" class="gt-element ${id||""}" ${src?'style="background-image:url(&quot;'+esc(encodeURI(src))+'&quot;)"':""}></span>`;
  }
  function chain(skill){
    const types={air:"Авиа",wound:"Ранен",down:"Сбит",all:"Все"};
    const parse=s=>String(s||"").toLowerCase().replaceAll("ё","е").split(/\s*(?:→|->|-)\s*/).map(k=>{
      k=k.trim();
      return Object.keys(types).find(id=>id===k||types[id].toLowerCase()===k)||
        ({injured:"wound",downed:"down",any:"all",airborne:"air"})[k];
    });
    for(const value of [skill.icon,skill.status]){
      const pair=parse(value);
      if(pair.length===2&&pair.every(Boolean))return {pair,text:pair.map(k=>types[k]).join(" → ")};
    }
    return {text:skill.status};
  }
  function percentage(entry) {
    const [done, total] = String(entry.count).split("/").map(Number);
    return total > 0 && done >= 0
      ? Math.min(100, Math.floor((100 * done) / total))
      : 0;
  }
  function knowledge(heroes) {
    const result = { ATK: 0, ЗАЩ: 0, HP: 0, earned: 0, total: 0 };
    for (const hero of heroes)
      for (const entry of projectFiles.loadedHero(hero.id)?.progress?.entries || []) {
        const reward =
          /^Увл\.\s*([AА][TТ][KК]|ЗАЩ|[HН][PР])\s*\+([\d.,]+)%$/iu.exec(
            String(entry.reward ?? "").trim(),
          );
        if (!reward) continue;
        result.total++;
        if (percentage(entry) !== 100) continue;
        result.earned++;
        const key =
          reward[1].length === 2
            ? "HP"
            : reward[1].toUpperCase() === "ЗАЩ"
              ? "ЗАЩ"
              : "ATK";
        result[key] += Math.round(Number(reward[2].replace(",", ".")) * 100);
      }
    return result;
  }
  const heroGroups = {
    element: ["Элемент", ["Огонь","Вода","Земля","Свет","Базовый","Тьма"]],
    role: ["Тип", ["Воин","Дальний бой","Танк","Поддержка"]],
    teamBuffs: ["Бафф команды", [
      "Нормальный урон АТК","Урон в ближнем бою","Урон дальнего боя",
      "Атк/Элемент Атк","Шанс критич. удара","Множитель критич. удара",
      "Урон навыка","Скорость восстановления навыка","Генерация щита в начале битвы","ЗАЩ","HP"
    ]],
    rarity: ["Редкость", ["Уникальный","Редкий","Нормальный"]]
  };
  const filterStyle=document.createElement("link");
  filterStyle.rel="stylesheet";
  filterStyle.href="css/hero-filter.css?v=567";
  document.head.append(filterStyle);
  let selected = new FormData();
  function matchesHero(h, choices=selected){
    if(choices.has("collab") && h.collab!==true)return false;
    if(choices.has("upgrade") && h.myth!==true && h.ascension!==true)return false;
    for(const key of ["element","role"]){
      const values=choices.getAll(key);
      if(values.length && !values.includes(symbol(h[key])))return false;
    }
    const rarity=choices.getAll("rarity");
    if(rarity.length && !rarity.includes(h.collab===true?"3":String(h.stars)))return false;
    const buffs=choices.getAll("teamBuffs");
    return !buffs.length || buffs.some(name=>h.teamBuffs?.includes(name));
  }
  function applyHeroFilter(next){
    selected=next;
    const types=next.getAll("element");
    state.element=types.length===1 ? filters.find(f=>symbol(elements[f])===types[0]) :
      types.length ? "Несколько стихий" : next.keys().next().done ? "Все герои" :
      next.has("collab") ? "Коллаборационные герои" : "По фильтру";
    app.querySelector("#hero-grid").scrollTop=0;
    render();
  }
  function heroFilterButton(){
    const active=!selected.keys().next().done;
    const label='<span class="hf-simple"><span>☰</span><span>'+esc(state.element)+'</span></span>';
    const icon='<span class="hf-icon'+(active?" hf-active":"")+'">'+ui("ic_filter_00")+'</span>';
    return button(label+icon,"hero-filter","filter hf-trigger",'aria-label="Фильтр Героев" aria-haspopup="dialog"');
  }
  function openHeroFilter(){
    const dialog=document.createElement("dialog");
    dialog.className="hf";
    dialog.setAttribute("aria-labelledby","hf-title");
    const option=(key,value,label,icon="")=>
      `<label><input type="checkbox" name="${key}" value="${esc(value)}" ${selected.getAll(key).includes(value)?"checked":""}>${icon}<span>${esc(label)}</span></label>`;
    const groups=Object.entries(heroGroups).map(([key,[title,values]])=>{
      const icons=key==="element"||key==="role";
      return `<section><h3>${title}</h3><div>${values.map((name,i)=>option(key,icons?symbol(name):key==="rarity"?String(3-i):name,name,icons?badge(name):"")).join("")}</div></section>`;
    }).join("");
    dialog.innerHTML=`<form><aside><h2>Другое</h2>${option("upgrade","yes","Исключить героев без мифа / восхождения")}${option("collab","yes","Только коллаборационные герои")}</aside>
      <div class="hf-main"><h2 id="hf-title">Фильтр Героев<button type="button" aria-label="Закрыть" class="hf-close">×</button></h2>
      <div class="hf-scroll">${groups}</div><footer><button type="button">Сбросить</button><button type="submit">ОК</button></footer></div></form>`;
    const form=dialog.querySelector("form");
    form.querySelector(".hf-close").onclick=()=>dialog.close();
    form.querySelector("footer button").onclick=()=>{for(const input of form.querySelectorAll("input"))input.checked=false};
    form.onsubmit=e=>{
      e.preventDefault();
      const next=new FormData(form);
      dialog.close();
      applyHeroFilter(next);
      app.querySelector(".hf-trigger")?.focus({preventScroll:true});
    };
    dialog.onclose=()=>dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  }
  function list() {
    const totals = knowledge(catalog);
    const gain = (key) =>
      "+" +
      (totals[key] / 100).toLocaleString("ru-RU", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 2,
      }) +
      "%";
    const found = catalog.filter(h=>matchesHero(h));
    return `${header("Знания героев")}<section class="list-layout"><div class="list-panel"><div class="hero-grid" id="hero-grid">${found.map((h) => button(`${img(h["character-icon"], "portrait", h.name)}<div class="hero-info"><b>${esc(h.name)}</b>${catalogStars(h)}${upgradeBadge(h)}<div class="tiny-icons">${badge(h.role)}${badge(h.element)}</div>${bar(h.progress)}</div>`, `hero:${h.id}`, "hero-card", `aria-label="${esc(h.name)}"`)).join("")}</div><footer class="list-footer"><span><img class="hero-count" alt="" src="media/ui/ic_hero_cha_00.png"> <span class="count-label">${esc(state.element)}</span> <b>${found.length}/${catalog.length}</b></span><label>Посмотреть макс улучшения <input type="checkbox" data-action="max" ${state.max ? "checked" : ""}></label><div class="filter-wrap">${heroFilterButton()}</div></footer></div><aside class="knowledge-bonus"><div class="bonus-panel"><h2>Бонус знания</h2><b>${totals.earned}/${totals.total}</b><div class="bonus-values">${[
      ["Увл. ATK", gain("ATK")],
      ["Увл. ЗАЩ", gain("ЗАЩ")],
      ["Увл. HP", gain("HP")],
    ]
      .map(([n, v]) => `<div><span>◆ ${n}</span><b>${v}</b></div>`)
      .join(
        "",
      )}</div><p>Бонус Знания дается с наградами прогресса героя. Бонус применяется ко всем Героям.</p></div></aside></section>`;
  }
  function chibi(p, n, cls = "chibi") {
    return `<span class="mini ${cls}">${p.chibi?.skins?.[n] ? `<canvas data-skin="${n}"></canvas>` : p["chibi"+n+"-icon"]?img(p["chibi"+n+"-icon"]):""}</span>`;
  }
  function profileTab(h) {
    const p = h.profile;
    return `<div class="profile-content scroll"><div class="evolutions" style="display:flex;flex-wrap:wrap;justify-content:center;gap:clamp(4px,1vw,18px);padding-inline:2%">${ranks(h).map(({n,skin,asc}) => `<div>${chibi(p, skin)}${stars(n,rankCard(h),asc)}</div>`).join("")}</div><h3>Инфо о Герое</h3><div class="facts">${[
      ["Рост", p.height],
      ["Возраст", p.age],
      ["Вес", p.weight],
      ["Вид", p.species],
      ["Роль", p.role],
      ["Элемент", p.element],
    ]
      .map(
        ([k, v]) =>
          `<div><span>${k}</span><b>${badge(["Роль", "Элемент"].includes(k) ? v : null,k==="Роль"?p["role-icon"]:k==="Элемент"?p["element-icon"]:null)}${esc(v)}</b></div>`,
      )
      .join(
        "",
      )}</div><h3>История</h3><p class="story">${esc(p.story)}</p></div>`;
  }
  // Значения только из записи. Переходим между известными состояниями.
  function currentStage(a) {
    return state.mode === "coop"
      ? a.coopRows[state.coopIndex]
      : a.stages[state.stage];
  }
  // Выбор внешнего вида оружия независим от снимков характеристик героя.
  const weaponChoice = new Map();
  function weaponPanel(a, detail = false) {
    const icons = a.weaponIcons || [];
    if (!icons.length) return "";
    const index = weaponChoice.get(state.hero) ?? icons.length - 1;
    const item=content.items.find(it=>it.id===a.itemIds?.[index]);
    const rank=Number(item?.rank??(index===1?6:5));
    const myth=rank===6;
    const label = myth ? "Мифическое оружие" : "Обычное оружие";
    // Use the gauntlet's catalog size unless the author sets a separate preview size.
    const size=Number(item?.abilityScale ?? (item?.category==="gauntlet" ? item.scale ?? 36 : null));
    const icon=size>0 && size<=100
      ? `<img class="staff" src="${esc(icons[index])}" alt="${label}" draggable="false" style="width:${size}%;height:${size}%;left:50%;top:49%;transform:translate(-50%,-50%);object-fit:contain">`
      : img(icons[index],"staff",label);
    const art = `<span class="weapon r${rank}">${icon}${lib.flags(item)}<span class="gear-stars">${'<img alt="" src="media/ui/ic_rank_star_green_00.png">'.repeat(rank)}</span></span>`;
    if (detail)
      return `<h3>${esc(hero().profile.name)} · ${label}</h3>${art}<p>${rank} ★</p>`;
    const view = 'aria-label="Посмотреть оружие"';
    return `<div class="gear">${button(art, "weapon-view", "gear-thumb", view)}
    ${button('<img src="media/ui/ic_detail_01.png" alt="">', "weapon-view", "gear-action", view)}
    ${icons.length > 1 ? button('<img src="media/ui/ic_item_change_00.png" alt="">', "weapon-change", "gear-action", 'aria-label="Сменить оружие"') : ""}</div>`;
  }
  function abilityControls(h) {
    const a = h.ability;
    if (!a?.stages?.length) {
      if (!a?.weaponIcons?.some(Boolean)) return "";
      const skin = ranks(h)[0]?.skin || 5;
      return `<div class="ability-card"><div class="crest">${chibi(h.profile, skin, "large-chibi")}</div>${weaponPanel(a)}</div>`;
    }
    const row = currentStage(a);
    const options = [
      ["Этап улучшения", stars(row.stars,rankCard(h),Number(row.stars)===5 && (row.ascended||row.skin==="asc5")), "stars"],
      ["Ур. героя", "Ур. " + row.level, "level"],
      ["Способ-ть Пробуждения", row.awake ? "Включить" : "Убрать", "awake"],
    ];
    return `<div class="ability-card"><div class="crest">${chibi(h.profile, row.skin || (row.stars===6&&h.profile.chibi?.skins?.asc6?"asc6":row.ascended&&h.profile.chibi?.skins?.asc5&&row.stars===5?"asc5":row.stars), "large-chibi")}</div>
          ${options
            .map(([label, value, key]) => {
              const fixed = choices(a, key).length < 2;
              const arrow = (direction) =>
                button(
                  "",
                  "adjust:" + key + ":" + direction,
                  direction === 1 ? "next" : "prev",
                  `aria-label="${label} ${direction}" ${fixed ? "disabled" : ""}`,
                );
              return `<div class="ability-option">${arrow(-1)}<div><small>${label}</small><strong>${value}</strong></div>${arrow(1)}</div>`;
            })
            .join("")}${weaponPanel(a)}</div>`;
  }
  // У каждой комбинации есть собственный снимок характеристик.
  function rowsFor(a) {
    return state.mode === "coop" ? a.coopRows : a.stages;
  }
  function choices(a, key) {
    const current = currentStage(a);
    const rows = rowsFor(a).filter(
      (r) =>
        key === "stars" ||
        (r.stars === current.stars &&
          (key === "level" || r.level === current.level)),
    );
    return [...new Set(rows.map((r) => r[key]))].sort((x, y) => x - y);
  }
  function adjust(key, dir) {
    const a = hero().ability,
      old = currentStage(a),
      values = choices(a, key);
    const target =
      values[(values.indexOf(old[key]) + dir + values.length) % values.length];
    const candidates = rowsFor(a).filter(
      (r) =>
        r[key] === target &&
        (key === "stars" ||
          (r.stars === old.stars &&
            (key === "level" || r.level === old.level))),
    );
    const score = (r) =>
      4 * (r.awake !== old.awake) +
      2 * (r.level !== old.level) +
      (r.level !== 100);
    const next = candidates.sort((x, y) => score(x) - score(y))[0];
    state[state.mode === "coop" ? "coopIndex" : "stage"] =
      rowsFor(a).indexOf(next);
  }
  function boundSkills(a,row){
    if(row.skills)return ["leader","normalAttack","special","chain"].map(key=>{
      const skill=row.skills[key];
      if(key!=="chain"||!skill||skill.icon==="groggy"||state.mode==="coop")return skill;
      // В записях без пробуждения часто есть только причина блокировки.
      let source=a.chain||skill;
      if(skill.locked && !chain(source).pair){
        const candidates=(a.stages||[]).filter(r=>r.skills?.chain &&
          !r.skills.chain.locked && chain(r.skills.chain).pair);
        const sameRank=r=>r.stars===row.stars && !!r.ascended===!!row.ascended;
        const match=candidates.find(r=>sameRank(r)&&r.level===row.level)
          || candidates.find(sameRank) || candidates[0];
        source=match?.skills.chain||skill;
      }
      return {...skill,icon:source.icon,status:source.status};
    });
    // Compatibility for profiles using the older shared arrays.
    return (a.skills||[]).map(([,name,text,min],i)=>{
      const locked=i===3&&!row.awake||i===2&&row.stars<5;
      const chainInfo=a.chain||{};
      const mode=Object.keys(a.leaderModes||{})[state.mode==="coop"?2:0];
      return {name,visible:i===2||row.stars>=min,locked,
        lockReason:i===2?"Необходимо улучшить до 5 класса":"Необходимо изучить Пробуждение",
        description:i===0&&mode?a.leaderModes[mode]:i===2&&row.stars===5?text.replace("30%","25%"):text.replace(/ Авиа → Ранен\.$/,""),
        mode,otherModes:a.leaderModes,icon:state.mode==="coop"?"groggy":chainInfo.icon,
        status:state.mode==="coop"?"Грогги":chainInfo.status||text.match(/(?:Авиа|Ранен|Сбит|Все) → (?:Авиа|Ранен|Сбит|Все)/i)?.[0]};
    });
  }
  function variants(skill){
    return [[skill?.mode,skill?.description],...Object.entries(skill?.otherModes||{}).filter(([name])=>name!==skill.mode)];
  }
  function skillIcon(i, skill) {
    if (i === 3 && skill.locked && skill.icon==="groggy")
      return '<img class="coop-locked" src="media/ui/actbtn_ic_groggy.png" alt="Требуется пробуждение">';
    const glyph = (name, cls = "") =>
      `<img class="${cls}" src="media/ui/${name}.png" alt="">`;
    if (i === 3 && skill.icon !== "groggy"){
      const {pair,text}=chain(skill);
      if(!pair)return glyph("ic_combo_chain_00");
      const part=(key,pos)=>{
        const id=key==="wound"?"poison":key;
        const frame="media/ui/frame_hexa_skill_combo_"+id+"_mini_00.png";
        return `<img class="${pos}" data-status="${key}" src="media/ui/combo_ic_${id}_00.png" style="background:transparent url('${frame}') center/100% 100% no-repeat;object-fit:contain" alt="">`;
      };
      return `<span class="chain-pair" role="img" aria-label="${esc(text)}">${part(pair[0],"from")}${part(pair[1],"to")}${glyph("ic_combo_chain_00", "link")}</span>`;
    }
    return glyph(
      [
        "actbtn_ic_lead_atk_00",
        "ic_normal_atk_00",
        "actbtn_ic_special_00",
        "actbtn_ic_groggy",
      ][i],
    );
  }
  function abilityTab(h) {
    const a = h.ability;
    if (!a?.stages?.length)
      return '<p class="empty">Характеристики ещё не добавлены.</p>';
    const row=currentStage(a), skills=boundSkills(a,row), i=state.skill;
    const skill=skills[i], locked=skill?.locked;
    const [leader,description]=variants(skill)[i===0?state.leader:0]||[];
    const mode = (id, label) =>
      button(label, "mode:" + id, state.mode === id ? "selected" : "");
    const skillAttrs=(entry,index)=>{
      const label=esc(entry.name||entry.lockReason||"");
      const dim=index===3 && entry.locked && entry.icon!=="groggy";
      return `aria-label="${label}" title="${label}"${dim?' style="opacity:.55"':""}`;
    };
    const highlight = (x) => esc(x).replace(/([+−-]\d+(?:[.,]\d+)?[ \u00a0\u202f]?%)/g, "<em>$1</em>");
    return `<div class="ability-content">
          <nav class="subtabs">${mode("normal", "Нормальная")}${mode("coop", "Co-op экспедиция")}</nav>
          <div class="stats"><div>${Object.entries(row.stats)
            .map(
              ([k, v]) =>
                `<div><span>◆ ${esc(k)}</span><b>${esc(v).replace(/\(([^)]+)\)/g, (match, value) => '<em class="' + (value.startsWith("×0") ? "loss" : "gain") + '">' + match + "</em>")}</b></div>`,
            )
            .join("")}</div>
          <div class="bonuses">${row.bonuses.map((x) => `<p>${highlight(x)}</p>`).join("")}</div></div></div>
          <div class="skill-row">${skills.map((entry,index)=>entry&&entry.visible!==false?button(skillIcon(index,entry),"skill:"+index,"hex"+(entry.locked&&index!==3?" unavailable":"")+(index===3?(entry.icon==="groggy"?" groggy":" paired"):"")+(i===index?" selected":""),skillAttrs(entry,index)):"").join("")}
          <p>Совместимое снаряжение: ${esc(a.snapshot.equipment)}</p>
          ${skill ? `<article class="skill-tip"><small>${esc(a.skillTypes?.[i])}</small><h3><span>${locked ? "???" : esc(skill.name)}</span>${i === 3 && !locked ? button("?", "chain-help", "tip-mode info8", 'aria-label="Помощь"') : ""}${button("×", "skill:" + state.skill, "", 'aria-label="Закрыть"')}</h3><p class="${locked ? "blocked" : ""}">${esc(locked?(skill.lockReason||"Навык недоступен"):description||"")}</p>${i===3&&!locked&&chain(skill).text?`<div class="statuses">${esc(chain(skill).text)}</div>`:""}${i===0&&leader&&!locked&&variants(skill).length>1 ? button(esc(leader) + ' <img src="media/ui/ic_item_change_00.png" alt="Сменить режим">', "leader", "tip-mode") : ""}</article>` : ""}</div>`;
  }
  function progressReward(reward) {
    if (/^\d+$/.test(reward)) return ui("gem") + "<b>" + esc(reward) + "</b>";
    const bonus = /^(.*(?:HP|ЗАЩ|АТК|ATK))\s+([+−-]?[\d.,]+%?)$/iu.exec(reward);
    return bonus ? `<span>${esc(bonus[1])}</span><span>${esc(bonus[2])}</span>` : esc(reward);
  }
  function progressTab(h) {
    return `<div class="progress-content scroll">${(h.progress.entries || []).map((e) => `<article><h3>${esc(e.title)}</h3><div class="progress-row"><section><div>Прогресс <b>${percentage(e)}%</b><b>${esc(e.count)}</b></div>${bar(percentage(e))}</section><span class="reward">${progressReward(e.reward)}</span>${button(percentage(e) === 100 ? "Завершено" : "В процессе", "none", "disabled")}</div></article>`).join("")}</div>`;
  }
  function profile() {
    const h = hero(),
      p = h.profile;
    return `<div class="profile-bg"></div><div class="hero-art live-art"></div>${header("Знания")}<section class="profile-layout"><aside class="identity">${state.tab === "ability" ? abilityControls(h) : ""}<div class="nameplate" ${state.tab === "ability" ? "hidden" : ""}><div class="completion">${esc(p.completion ?? 100)}% ${bar(p.completion ?? 100)}</div><div class="voice-line">${esc(actor(h))}</div><div class="name-line"><div><small>${esc(p.profession)}</small><h2>${esc(p.name)}</h2></div><div>${button(ui("btn_illust_switch_00"), "gallery", "round", 'aria-label="Выбрать иллюстрацию"')}${button(ui("btn_illust_full_00"), "gallery-full", "round", 'aria-label="Посмотреть иллюстрацию"')}</div></div></div></aside><div class="detail"><nav class="tabs">${[
      ["profile", "Профиль"],
      ["ability", "Способность"],
      ["progress", "Прогресс"],
    ]
      .map(([id, label]) =>
        button(label, `tab:${id}`, state.tab === id ? "selected" : ""),
      )
      .join(
        "",
      )}</nav>${state.tab === "profile" ? profileTab(h) : state.tab === "ability" ? abilityTab(h) : progressTab(h)}</div></section>`;
  }
  function galleryPanel() {
    const h = hero(),
      v = currentIllust(),
      phrases = h[v.phrases] || [];
    if (state.galleryMode === "choose")
      return `<h3>Иллюстрация</h3><div class="gallery-list">${h.illustrations.map((i) => button(`${img(i.image, "gallery-thumb")}<div><small>[${esc(i.label)}]</small><b>${esc(i.name)}</b></div>`, `variant:${i.id}`, `variant ${v.id === i.id ? "selected" : ""}`, i.ready ? "" : 'disabled title="Иллюстрация пока недоступна"')).join("")}</div>`;
    if (state.galleryMode === "phrases")
      return `<h3>Список речи</h3>${voiceTabs(h)}<div class="gallery-list">${phrases.map((p, i) => !hasVoice(p, voiceLanguage(h)) ? "" : button(`${ui("ic_voice_00")}<span>${esc(p.name)}</span>`, `phrase:${i}`, `phrase ${state.phrase === i ? "selected" : ""}`)).join("")}</div>`;
    return "";
  }
  function galleryActions() {
    return `${button("Список речи", "gallery-phrases")}${button("Иллюстрация", "gallery-choose")}${button(state.galleryMode === "full" ? "Меню" : "Скрыть меню", "gallery-full-toggle")}`;
  }
  function gallery() {
    const v = currentIllust();
    const media = v.animated
      ? `<div class="live-art live-gallery" style="background-image:url('${esc(v.rig.background)}')"></div>`
      : img(v.fullImage || v.image, "gallery-image", v.name);
    return `<div class="gallery-shell ${state.galleryMode === "full" ? "gallery-full" : ""}"><header class="gallery-header">${button(ui("btn_back_arrow_00"), "back", "back", 'aria-label="Назад"')}<b>${esc(v.name)}</b></header><div class="gallery-art">${media}<span class="gallery-voice">${esc(actor(hero(),v))}</span><div class="subtitle" hidden></div></div><section class="gallery-panel" ${state.galleryMode === "full" ? "hidden" : ""}>${galleryPanel()}</section><nav class="gallery-actions">${galleryActions()}</nav></div>`;
  }
  // Update UI independently: keep the original Spine canvas or image mounted while selecting phrases or toggling the menu.
  function updateGallery() {
    const panel = app.querySelector(".gallery-panel");
    const subtitle = app.querySelector(".subtitle");
    app.querySelector(".gallery-voice").textContent=actor(hero(),currentIllust());
    const oldList = panel.querySelector(".gallery-list");
    if (oldList)
      state.scrolls[panel.dataset.mode || "choose"] = oldList.scrollTop;
    panel.hidden = state.galleryMode === "full";
    panel.innerHTML = galleryPanel();
    const list = panel.querySelector(".gallery-list");
    if (list) list.scrollTop = state.scrolls[state.galleryMode] || 0;
    panel.dataset.mode = state.galleryMode;
    app
      .querySelector(".gallery-shell")
      .classList.toggle("gallery-full", state.galleryMode === "full");
    app.querySelector(".gallery-actions").innerHTML = galleryActions();
    window.GTStage?.fit();
    subtitle.hidden = state.phrase === null;
    subtitle.textContent =
      state.phrase === null
        ? ""
        : hero()[currentIllust().phrases]?.[state.phrase]?.text || "";
  }
  const frames = new Map();
  function render() {
    const scroll = app.querySelector("#hero-grid")?.scrollTop || 0;
    app.className =
      state.page === "gallery"
        ? "gallery-page"
        : "landscape " + (state.page === "profile" ? "profile-page" : "");
    // Оставляем прежние холсты и текущий кадр при переключении вкладок.
    const previous = app.querySelector(".hero-art.ready");
    for (const c of app.querySelectorAll("canvas[data-skin].ready"))
      frames.set(c.dataset.skin, c);
    const oldGear = app.querySelector(".gear");
    const menuTop = app.querySelector(".category8")?.scrollTop || 0;
    app.innerHTML =
      state.page === "lore" ? lore.view() :
      state.page === "news"
        ? lib.feed()
        : state.page === "items"
          ? lib.library()
          : state.page === "home"
            ? home()
            : state.page === "list"
              ? list()
              : state.page === "profile"
                ? profile()
                : gallery();
    const nextGear = app.querySelector(".gear");
    if (oldGear && nextGear && oldGear.innerHTML === nextGear.innerHTML)
      nextGear.replaceWith(oldGear);
    if (app.querySelector(".category8"))
      app.querySelector(".category8").scrollTop = menuTop;
    if (previous && state.page === "profile")
      app.querySelector(".hero-art").replaceWith(previous);
    for (const c of app.querySelectorAll("canvas[data-skin]")) {
      const saved = frames.get(c.dataset.skin);
      if (saved) c.replaceWith(saved);
    }
    if (state.page === "list") frames.clear();
    if (app.dataset.page !== state.page)
      app.animate([{ opacity: 0.94 }, { opacity: 1 }], { duration: 240 });
    app.dataset.page = state.page;
    const inLore = state.page === "lore";
    parent.studioOrientation?.lock(inLore);
    window.sectionMusic(inLore ? lore.music() : "");
    if (inLore) lore.mount();
    const active = ["profile", "gallery"].includes(state.page);
    window.GTStage?.mount(
      app,
      active ? hero().profile : null,
      active
        ? state.page === "profile"
          ? hero().illustrations.find((i) => i.ready)?.rig
          : currentIllust().rig
        : null,
    );
    if (state.page === "list")
      app.querySelector("#hero-grid").scrollTop = scroll;
  }
  // Dynamic registration: a catalog entry points to its own data file. No HTML edits are required.
  const pending = new Map();
  function loadHero(id) {
    if (db[id]) return Promise.resolve(db[id]);
    const entry = catalog.find((h) => h.id === id);
    if (!entry?.dataFile) return Promise.resolve(null);
    if (pending.has(id)) return pending.get(id);
    const promise=projectFiles.profile(id).then(data=>{
      registerHero({src:new URL(entry.dataFile,document.baseURI).href},data);
      return db[id];
    }).finally(() => pending.delete(id));
    pending.set(id, promise);
    return promise;
  }
  function toast(msg) {
    document.querySelector(".toast")?.remove();
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    document.body.append(el);
    setTimeout(() => el.remove(), 2500);
  }
  async function openHero(value){
        try {
          await projectFiles.enter("list");
          const loaded = await loadHero(value);
          if (!loaded) return toast("Профиль этого героя ещё не добавлен.");
          frames.clear();
          state.hero = value;
          state.tab = "profile";
          state.mode = "normal";
          state.stage = Math.max(0, (loaded.ability?.stages?.length ?? 0) - 1);
          state.variant = loaded.illustrations.find((i) => i.ready)?.id || null;
          state.page = "profile";
        } catch (err) {
          return toast(err.message);
        }
    render();app.scrollTop=0;
  }
  function back() {
    voice.pause();
    if (state.page === "gallery") {
      state.page = "profile";
      state.phrase = null;
    } else if (state.page === "profile") state.page = "list";
    else if (state.page === "news") state.page = lib.back();
    else if (state.page === "lore") {
      if (app.querySelector(".lr-detail")) return app.querySelector(".lr-close").click();
      state.page = lore.back();
    }
    else if (state.page === "list" || state.page === "items")
      state.page = "home";
    else return;
    render();
  }
  app.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const [action, ...rest] = el.dataset.action.split(":");
    const value = rest.join(":");
    if (!["skill", "leader", "chain-help"].includes(action)) state.skill = null;
    if (action !== "chain-help") state.helpOpen = false;
    if(projectFiles.busy)return;
    if(["news","items","list","sets"].includes(action)){
      try{await projectFiles.enter(action)}
      catch(err){toast("Не удалось открыть раздел. "+err.message);return}
    }
    const route = lib.route(action, value, el);
    if (route) {
      if (route !== true) {
        state.page = route;
        render();
        app.scrollTop = 0;
      }
      return;
    }
    switch (action) {
      case "weapon-change": {
        const icons = hero().ability.weaponIcons;
        weaponChoice.set(
          state.hero,
          ((weaponChoice.get(state.hero) ?? icons.length - 1) + 1) %
            icons.length,
        );
        break;
      }
      case "weapon-view": {
        const a = hero().ability;
        const id =
          a.itemIds?.[weaponChoice.get(state.hero) ?? a.itemIds.length - 1];
        if (id) {
          const skin = a.stages?.length ? currentStage(a).stars : ranks(hero())[0]?.skin;
          lib.inspect(id, hero().profile, skin, state.hero);
          return;
        }
        const dialog = document.getElementById("equipment");
        dialog.className = "";
        dialog.innerHTML =
          '<section></section><form method="dialog"><button>Закрыть</button></form>';
        dialog.querySelector("section").innerHTML = weaponPanel(
          hero().ability,
          true,
        );
        dialog.showModal();
        return;
      }
      case "back":
        back();
        return;
      case "list":
        state.page = "list";
        break;
      case "hero":return openHero(value);
      case "hero-filter":
        return openHeroFilter();
      case "max":
        state.max = el.checked;
        break;
      case "tab":
        state.tab = value;
        break;
      case "mode":
        if(value!==state.mode){
          const a=hero().ability, old=currentStage(a), rows=value==="coop"?a.coopRows:a.stages;
          if(!rows?.length)return toast("Нет данных для этого режима");
          const score=r=>4*(r.stars!==old.stars)+2*(r.level!==old.level)+(r.awake!==old.awake);
          state[value==="coop"?"coopIndex":"stage"]=rows.reduce((best,r,k)=>score(r)<score(rows[best])?k:best,0);
        }
        state.mode = value;
        break;
      case "gallery":
      case "gallery-full":
        if (!state.variant) return;
        state.page = "gallery";
        state.scrolls = {};
        state.previousMode = "choose";
        state.galleryMode = action === "gallery" ? "choose" : "full";
        state.phrase = null;
        break;

      case "variant":
        if (!hero().illustrations.some((i) => i.id === value && i.ready))
          return;
        voice.pause();
        if (state.variant === value) return;
        state.scrolls = {};
        state.variant = value;
        state.phrase = null;
        break;
      case "gallery-choose":
        state.galleryMode = "choose";
        state.phrase = null;
        break;
      case "gallery-phrases":
        state.galleryMode = "phrases";
        state.phrase = null;
        break;
      case "gallery-full-toggle":
        if (state.galleryMode === "full")
          state.galleryMode = state.previousMode || "choose";
        else {
          state.previousMode = state.galleryMode;
          state.galleryMode = "full";
        }
        state.phrase = null;
        break;
      case "voice":
        if(!hero().voices?.[value] || value===selectedVoice) return;
        selectedVoice=value;
        try { localStorage.setItem("galleryVoice",value); } catch {}
        if(state.phrase!==null) speak();
        else voice.pause();
        updateGallery();
        return;
      case "phrase":
        state.phrase = Number(value);
        speak();
        break;
      case "help":
        return toast("Локальный прототип раздела знаний.");

      case "lore":
        parent.studioOrientation?.lock(true);
        try { await projectFiles.enter("lore",lore.load); }
        catch (err) { parent.studioOrientation?.lock(false); return toast("Ошибка загрузки Лора. "+err.message); }
        lore.reset();
        state.page = "lore";
        break;
      case "rewards":
      case "none":
        return;
      case "adjust":
        adjust(rest[0], Number(rest[1]));
        break;
      case "leader":
        state.leader =
          (state.leader + 1) % variants(boundSkills(hero().ability,currentStage(hero().ability))[0]).length;
        break;
      case "chain-help":
        showGuide();
        return;
      case "skill":
        state.leader = 0;
        state.skill = state.skill === Number(value) ? null : Number(value);
        break;
      case "unavailable":
        return toast("Данные для этого состояния ещё не добавлены.");
      default:
        return;
    }
    if (
      state.page === "gallery" &&
      [
        "gallery-choose",
        "gallery-phrases",
        "gallery-full-toggle",
        "phrase",
      ].includes(action)
    )
      updateGallery();
    else render();
  });
  document.addEventListener("keydown", (e) => {
    if (projectFiles.busy || document.querySelector("dialog[open]")) return;
    if (e.key === "Escape") {
      if (state.skill !== null) {
        state.skill = null;
        render();
      } else back();
    }
  });
  app.addEventListener("stage-error", () =>
    toast("Не удалось запустить Spine. Проверьте поддержку WebGL."),
  );
  function scale() {
    const s = Math.min(innerWidth / 1280, innerHeight / 590);
    document.documentElement.style.setProperty("--scale", s);
    window.GTStage?.fit();
  }
  addEventListener("resize", scale);
  scale();
  render();

}).catch(err=>{
  console.error(err);
  const label=document.getElementById("app");
  label.textContent=err.message;
});
