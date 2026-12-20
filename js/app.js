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
  function voiceTabs(h) {
    const choices=Object.entries(h.voices || {});
    if(choices.length<2) return "";
    return '<nav class="voice-tabs" aria-label="Озвучка">'+choices.map(([code,label])=> {
      const active=code===(h.voices[selectedVoice]?selectedVoice:"en");
      return button(esc(label),"voice:"+code,active?"on":"",`aria-pressed="${active}"`);
    }).join("")+'</nav>';
  }
  function speak() {
    voice.pause();
    const h=hero(), line=h[currentIllust().phrases]?.[state.phrase];
    if(!line?.waf) return;
    const lang=h.voices?.[selectedVoice]?selectedVoice:"en";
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
    variant: "myth",
    galleryMode: "choose",
    phrase: null,
    filterOpen: false,
    mode: "normal",
    stage: 4,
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
  const stars = (n, myth = false) =>
    `<span class="stars ${myth ? "myth" : ""}">${Array.from({ length: n }, () => ui(myth ? "herostar_myth_red_on" : "herostar_gold_on")).join("")}</span>`;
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
    return `${header("Знания")}<section class="home-cards">${cards.map((c) => button(`<h1>${c.name}</h1><div class="ornament">✦</div><strong class="${c.progress ? "" : "hidden-progress"}">${c.progress || "&nbsp;"}</strong><div class="book">${c.icon.endsWith(".svg") ? img("assets/ui/"+c.icon) : ui(c.icon)}</div>`, c.action, `knowledge-card ${c.cls}`, "")).join("")}</section>`;
  }
  function badge(label) {
    if (label === "Земля" || label === "Поддержка")
      return `<span role="img" aria-label="${label}" class="gt-element ${label === "Земля" ? "earth" : "support"}"></span>`;
    if (!label) return "";
    return esc(label);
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
      for (const entry of hero.entries || []) {
        const reward =
          /^Увл\.\s*([AА][TТ][KК]|ЗАЩ|[HН][PР])\s*\+([\d.,]+)%$/iu.exec(
            entry.reward.trim(),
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
  function list() {
    const totals = knowledge(catalog);
    const gain = (key) =>
      "+" +
      (totals[key] / 100).toLocaleString("ru-RU", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 2,
      }) +
      "%";
    const found = catalog.filter(
      (h) => !elements[state.element] || h.element === elements[state.element],
    );
    return `${header("Знания героев")}<section class="list-layout"><div class="list-panel"><div class="hero-grid" id="hero-grid">${found.map((h) => button(`${img(h["character-icon"], "portrait", h.name)}<div class="hero-info"><b>${esc(h.name)}</b>${stars(state.max ? (h.myth ? 6 : 5) : h.stars, h.myth)}${state.max && h.myth ? '<span class="myth-badge" role="img" aria-label="Миф"></span>' : ""}<div class="tiny-icons">${badge(h.role)}${badge(h.element)}</div>${bar(h.progress)}</div>`, `hero:${h.id}`, "hero-card", `aria-label="${esc(h.name)}"`)).join("")}</div><footer class="list-footer"><span><img class="hero-count" alt="" src="media/ui/ic_hero_cha_00.png"> ${esc(state.element)} <b>${found.length}/${catalog.length}</b></span><label>Посмотреть макс улучшения <input type="checkbox" data-action="max" ${state.max ? "checked" : ""}></label><div class="filter-wrap">${button(`<span>☰</span>${esc(state.element)}${ui("ic_filter_00")}`, "filter", "filter")}${state.filterOpen ? `<div class="filter-menu">${filters.map((f) => button(esc(f) + (f === state.element ? "　✓" : ""), `element:${f}`, f === state.element ? "selected" : "")).join("")}</div>` : ""}</div></footer></div><aside class="knowledge-bonus"><div class="bonus-panel"><h2>Бонус знания</h2><b>${totals.earned}/${totals.total}</b><div class="bonus-values">${[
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
    return `<span class="mini ${cls}">${p.chibi?.skins[n] ? `<canvas data-skin="${n}"></canvas>` : img(p["chibi" + n + "-icon"])}</span>`;
  }
  function profileTab(h) {
    const p = h.profile;
    return `<div class="profile-content scroll"><div class="evolutions">${[6, 5, 4, 3].map((n) => `<div>${chibi(p, n)}${stars(n, n === 6)}</div>`).join("")}</div><h3>Инфо о Герое</h3><div class="facts">${[
      ["Рост", p.height],
      ["Возраст", p.age],
      ["Вес", p.weight],
      ["Вид", p.species],
      ["Роль", p.role],
      ["Элемент", p.element],
    ]
      .map(
        ([k, v]) =>
          `<div><span>${k}</span><b>${badge(["Роль", "Элемент"].includes(k) ? v : null)}${esc(v)}</b></div>`,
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
    const rank=item?.rank??(index===1?6:5);
    const myth=rank===6;
    const label = myth ? "Мифическое оружие" : "Обычное оружие";
    const art = `<span class="weapon ${myth ? "rare" : "base"}">${img(icons[index], "staff", label)}${lib.flags(item)}<span class="gear-stars">${'<img alt="" src="media/ui/ic_rank_star_green_00.png">'.repeat(rank)}</span></span>`;
    if (detail)
      return `<h3>${esc(hero().profile.name)} · ${label}</h3>${art}<p>${rank} ★</p>`;
    const view = 'aria-label="Посмотреть оружие"';
    return `<div class="gear">${button(art, "weapon-view", "gear-thumb", view)}
    ${button('<img src="media/ui/ic_detail_01.png" alt="">', "weapon-view", "gear-action", view)}
    ${icons.length > 1 ? button('<img src="media/ui/ic_item_change_00.png" alt="">', "weapon-change", "gear-action", 'aria-label="Сменить оружие"') : ""}</div>`;
  }
  function abilityControls(h) {
    const a = h.ability;
    if (!a?.stages?.length) return "";
    const row = currentStage(a);
    const options = [
      ["Этап улучшения", stars(row.stars, row.stars === 6), "stars"],
      ["Ур. героя", "Ур. " + row.level, "level"],
      ["Способ-ть Пробуждения", row.awake ? "Включить" : "Убрать", "awake"],
    ];
    return `<div class="ability-card"><div class="crest">${chibi(h.profile, row.stars, "large-chibi")}</div>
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
    if(row.skills)return ["leader","normalAttack","special","chain"].map(key=>row.skills[key]);
    // Compatibility for profiles using the older shared arrays.
    return (a.skills||[]).map(([,name,text,min],i)=>{
      const locked=i===3&&!row.awake||i===2&&row.stars<5;
      const mode=Object.keys(a.leaderModes||{})[state.mode==="coop"?2:0];
      return {name,visible:i===2||row.stars>=min,locked,
        lockReason:i===2?"Необходимо улучшить до 5 класса":"Необходимо изучить Пробуждение",
        description:i===0&&mode?a.leaderModes[mode]:i===2&&row.stars===5?text.replace("30%","25%"):text.replace(/ Авиа → Ранен\.$/,""),
        mode,otherModes:a.leaderModes,icon:state.mode==="coop"?"groggy":"air-wound",
        status:state.mode==="coop"?"Грогги":"Авиа → Ранен"};
    });
  }
  function variants(skill){
    return [[skill?.mode,skill?.description],...Object.entries(skill?.otherModes||{}).filter(([name])=>name!==skill.mode)];
  }
  function skillIcon(i, skill) {
    if (i === 3 && skill.locked)
      return skill.icon === "groggy"
        ? '<img class="coop-locked" src="media/ui/actbtn_ic_groggy.png" alt="Требуется пробуждение">'
        : '<span class="chain-pair"><i class="from cross">×</i><i class="to cross">×</i><img class="link" src="media/ui/ic_combo_chain_00.png" alt=""></span>';
    const glyph = (name, cls = "") =>
      `<img class="${cls}" src="media/ui/${name}.png" alt="">`;
    if (i === 3 && skill.icon !== "groggy")
      return `<span class="chain-pair">${glyph("air", "from")}${glyph("wound", "to")}${glyph("ic_combo_chain_00", "link")}</span>`;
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
    const highlight = (x) => esc(x).replace(/(\+[0-9,]+%)/g, "<em>$1</em>");
    return `<div class="ability-content">
          <nav class="subtabs">${mode("normal", "Нормальная")}${mode("coop", "Co-op экспедиция")}</nav>
          <div class="stats"><div>${Object.entries(row.stats)
            .map(
              ([k, v]) =>
                `<div><span>◆ ${esc(k)}</span><b>${esc(v).replace(/\(([^)]+)\)/g, (match, value) => '<em class="' + (value.startsWith("×0") ? "loss" : "gain") + '">' + match + "</em>")}</b></div>`,
            )
            .join("")}</div>
          <div class="bonuses">${row.bonuses.map((x) => `<p>${highlight(x)}</p>`).join("")}</div></div></div>
          <div class="skill-row">${skills.map((entry,index)=>entry&&entry.visible!==false?button(skillIcon(index,entry),"skill:"+index,"hex"+(entry.locked&&index!==3?" unavailable":"")+(index===3?(entry.icon==="groggy"?" groggy":" paired"):"")+(i===index?" selected":""),`aria-label="${esc(entry.name)}" title="${esc(entry.name)}"`):"").join("")}
          <p>Совместимое снаряжение: ${esc(a.snapshot.equipment)}</p>
          ${skill ? `<article class="skill-tip"><small>${esc(a.skillTypes?.[i])}</small><h3>${locked ? "???" : esc(skill.name)}${button("×", "skill:" + state.skill, "", 'aria-label="Закрыть"')}</h3><p class="${locked ? "blocked" : ""}">${esc(locked?(skill.lockReason||"Навык недоступен"):description||"")}</p>${i===3&&!locked&&skill.status?`<div class="statuses">${esc(skill.status)}</div>`:""}${i===0&&leader&&!locked&&variants(skill).length>1 ? button(esc(leader) + ' <img src="media/ui/ic_item_change_00.png" alt="Сменить режим">', "leader", "tip-mode") : i === 3 && !locked ? button("?", "chain-help", "tip-mode info8", 'aria-label="Помощь"') : ""}</article>` : ""}</div>`;
  }
  function progressTab(h) {
    return `<div class="progress-content scroll">${(h.progress.entries || []).map((e) => `<article><h3>${esc(e.title)}</h3><div class="progress-row"><section><div>Прогресс <b>${percentage(e)}%</b><b>${esc(e.count)}</b></div>${bar(percentage(e))}</section><span class="reward">${/^\d+$/.test(e.reward) ? ui("gem") + "<b>" + esc(e.reward) + "</b>" : esc(e.reward)}</span>${button(percentage(e) === 100 ? "Завершено" : "В процессе", "none", "disabled")}</div></article>`).join("")}</div>`;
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
      return `<h3>Список речи</h3>${voiceTabs(h)}<div class="gallery-list">${phrases.map((p, i) => button(`${ui("ic_voice_00")}<span>${esc(p.name)}</span>`, `phrase:${i}`, `phrase ${state.phrase === i ? "selected" : ""}`)).join("")}</div>`;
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
          state.hero = value;
          state.tab = "profile";
          state.mode = "normal";
          state.stage = Math.max(
            0,
            loaded.ability?.stages?.findIndex((r) => r.level === 150) ?? 0,
          );
          state.variant = loaded.illustrations.find((i) => i.ready)?.id || null;
          state.page = "profile";
          state.filterOpen = false;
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
    else if (state.page === "list" || state.page === "items")
      state.page = "home";
    else return;
    state.filterOpen = false;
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
          lib.inspect(id, hero().profile, currentStage(a).stars, state.hero);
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
      case "filter":
        state.filterOpen = !state.filterOpen;
        break;
      case "element":
        state.element = value;
        state.filterOpen = false;
        app.querySelector("#hero-grid").scrollTop = 0;
        break;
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
        updateGallery();
        return;
      case "phrase":
        state.phrase = Number(value);
        speak();
        break;
      case "help":
        return toast("Локальный прототип раздела знаний.");

      case "lore":
        return toast("Раздел «Лор» ещё не подготовлен.");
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
