/* Один экземпляр большой модели на героя. При смене вкладки меняется только камера.
   Маленькие модели используют общий буфер, чтобы не создавать WebGL-контекст на каждый скин. */
window.GTStage = (() => {
  const R = window.GTSpine;
  // Решаем IK в родных координатах Spine. Инверсия Y выполняется после расчёта позы.
  R.spineSettings.yDown = false;
  const cache = new WeakMap();
  async function read(src, method){
    const response=await fetch(src);
    if(!response.ok)throw Error(src);
    return response[method]();
  }
  let artRenderer,
    spriteRenderer,
    frame,
    revision = 0;
  let portrait,
    minis = [],
    view,
    last = 0,
    lastSprite = 0;

  async function decode(config) {
    const url=new URL(config.src,document.baseURI);
    const files=await read(url,"json");
    const image=new Image();
    image.src=new URL(files.texture,url);
    const [atlasText,buffer]=await Promise.all([read(new URL(files.atlas,url),"text"),
      read(new URL(files.skeleton,url),"arrayBuffer"),image.decode()]);
    const texture = new R.BaseTexture(image, {
      alphaMode: R.ALPHA_MODES.PMA,
      wrapMode: R.WRAP_MODES.CLAMP,
      scaleMode: R.SCALE_MODES.NEAREST,
      mipmap: R.MIPMAP_MODES.OFF,
    });
    const atlas = new R.TextureAtlas(atlasText, (_, done) => done(texture));
    const binary = new R.SkeletonBinary(new R.AtlasAttachmentLoader(atlas));
    const bytes = new Uint8Array(buffer);
    return { data: binary.readSkeletonData(bytes), poses: new Map() };
  }

  async function model(config, skin = "", loop = config.loop, channel = "page") {
    if (!cache.has(config))
      cache.set(
        config,
        decode(config).catch((error) => {
          cache.delete(config);
          throw error;
        }),
      );
    const { data, poses } = await cache.get(config);
    // Профиль и примерка используют общие данные Spine, но у каждого свой цикл обновления.
    const poseKey = channel + ":" + skin + "@" + loop;
    if (!poses.has(poseKey)) {
      const rig = new R.Spine(data);
      rig.autoUpdate = false;
      if (skin) {
        const requested=config.src.split("/").pop().replace(/\.json$/,"");
        const selected=data.findSkin(requested)||data.findSkin(skin)||data.skins[0];
        if(selected)rig.skeleton.setSkin(selected);
      }
      rig.skeleton.setSlotsToSetupPose();
      rig.state.setAnimation(0, loop, true);
      // Secondary timelines are authored in the skeleton. Keep their own timing.
      const tracks=config.tracks ?? (loop==="idle_side"?["[sub]"+loop]:[]);
      tracks.forEach((name,i)=>{
        if(name!==loop && data.findAnimation(name))rig.state.setAnimation(i+1,name,true);
      });
      rig.state.timeScale = config.speed ?? 1;
      rig.update(0);
      poses.set(poseKey, rig);
    }
    return poses.get(poseKey);
  }

  function renderer() {
    return new R.Renderer({
      width: 1,
      height: 1,
      backgroundAlpha: 0,
      antialias: false,
      resolution: 1,
      powerPreference: "low-power",
    });
  }

  // Вычисляем один раз в координатах Spine. Плащ или оружие сбоку
  // не должны сдвигать центральную ось персонажа.
  const framing = new WeakMap();
  function galleryFrame(rig, cam){
    const legacy = cam && cam.x===.49 && (
      (cam.height===3980 && cam.y===.17) ||
      (cam.height===3840 && cam.y===.202) ||
      (cam.height===2630 && cam.y===.18));
    if(cam?.height>0 && (cam.auto===false || (!legacy && cam.auto!==true)))
      return {x:.5,y:.18,...cam};
    if(framing.has(rig))return framing.get(rig);
    const skeleton=rig.skeleton;
    let {x,y,width,height}=skeleton.data;
    if(!(height>0 && width>0 && Number.isFinite(x+y))){
      const point=()=>({set(a,b){this.x=a;this.y=b}});
      const start=point(),size=point();
      skeleton.getBounds(start,size,[]);
      x=start.x;y=start.y;width=size.x;height=size.y;
    }
    if(!Number.isFinite(x+y+width+height)||height<=0||width<=0)
      return {height:3980,x:.5,y:.17};
    // Вертикальная фигура занимает около 85% кадра. Для компактной
    // композиции оставляем больше места вокруг реквизита и поднятых рук.
    const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
    const compact=clamp((width/height-.72)/.22,0,1)*clamp((3250-height)/900,0,1);
    const span=height/(.844-.124*compact);
    const top=.12+(y+height)/span;
    const axis=clamp(0,x+width*.2,x+width*.8);
    const frame={height:span,x:.5-axis/(span*.65),y:top};
    framing.set(rig,frame);
    return frame;
  }
  function fit() {
    if (!view || !portrait) return;
    const frame = view.getBoundingClientRect();
    const box = artRenderer.view.getBoundingClientRect();
    const ratio = Math.min(
      devicePixelRatio * 2,
      2200 / Math.max(1, box.height, box.width),
    );
    const w = Math.max(1, Math.round(box.width * ratio));
    const h = Math.max(1, Math.round(box.height * ratio));
    if (artRenderer.width !== w || artRenderer.height !== h)
      artRenderer.resize(w, h);
    const gallery = view.classList.contains("live-gallery");
    const cam = gallery
      ? galleryFrame(portrait.rig,portrait.config.galleryCamera)
      : portrait.config.profileCamera ?? {scale:.29,x:.49,y:.2};
    // Дополнительная высота холста расширяет обзор вокруг исходного кадра.
    const wideProfile = !gallery && view.classList.contains("hero-art") &&
      matchMedia("(aspect-ratio > 6/5)").matches;
    // Масштаб и точка привязки относятся к фону даже при расширенном холсте.
    const frameHeight = wideProfile ? w * 590 / 570 : frame.height * ratio;
    const scale = gallery ? frameHeight / cam.height : (frameHeight / 590) * cam.scale;
    portrait.rig.scale.set(scale, -scale);
    portrait.rig.position.set(
      (frame.left - box.left + frame.width * cam.x) * ratio,
      (frame.top - box.top) * ratio + (wideProfile ? (h - frameHeight) / 2 : 0) + frameHeight * cam.y,
    );
  }
  const observer = new ResizeObserver(fit);

  function drawMini({ canvas, rig, offsetX=0 }, dt) {
    // Запас вокруг модели сохраняет эффекты, не меняя масштаб и положение ног.
    const cell=window.GTModelFrame.cell;
    const buffer=100, originY=72;
    const box=canvas.parentElement.getBoundingClientRect();
    const wearer=!!canvas.closest?.(".costume-users");
    const ability=!!canvas.closest?.(".crest");
    // На карточке 118 px силуэт Клода занимает примерно 84 px.
    const side=Math.min(box.width,box.height)*(wearer?1.44:1);
    if(!side)return;
    const span=side*buffer/cell.span;
    const size=Math.max(1,Math.round(span*devicePixelRatio));
    const style=canvas.style;
    const width=100*span/box.width+"%";
    const height=100*span/box.height+"%";
    const left=50-50*span/box.width+"%";
    const top=100*(cell.y-side*originY/cell.span/box.height)+"%";
    if(canvas._frameWidth!==box.width || canvas._frameHeight!==box.height){
      canvas._frameWidth=box.width; canvas._frameHeight=box.height;
      style.width=width; style.height=height;
      style.left=left; style.top=top; style.right=style.bottom="auto";
    }
    if(canvas.width!==size)canvas.width=canvas.height=size;
    if(spriteRenderer.width!==size)spriteRenderer.resize(size,size);
    rig.scale.set(size/buffer,-size/buffer);
    // Поправка силуэта только в способностях. Координаты костей и оружия сохранены.
    rig.position.set(size*(.5+(ability?offsetX:0)/buffer),size*originY/buffer);
    rig.update(dt);
    spriteRenderer.render(rig);
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spriteRenderer.view, 0, 0);
    canvas.classList.add("ready");
  }

  function tick(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (portrait) {
      portrait.rig.update(dt);
      // Ослабляем только свечение. Оригинальный цвет слота не изменяется.
      for (const slot of portrait.rig.skeleton.slots) {
        if (slot.data.blendMode === 1 || /^weapon_light/.test(slot.data.name)) {
          portrait.rig.slotContainers[slot.data.index].alpha =
            slot.color.a * (portrait.config.lightStrength ?? 0.65);
        }
      }
      artRenderer.render(portrait.rig);
      view.classList.add("ready");
    }
    if (now - lastSprite >= 30) {
      for (const mini of minis)
        drawMini(mini, Math.min(0.1, (now - lastSprite) / 1000));
      lastSprite = now;
    }
    frame = requestAnimationFrame(tick);
  }

  async function mount(root, profile, animated, loadHero) {
    const token = ++revision;
    observer.disconnect();
    cancelAnimationFrame(frame);
    portrait = view = null;
    minis = [];
    if (!profile) return;
    const target = animated && root.querySelector(".live-art");
    const config = animated;
    const tasks = [];
    if (target && config)
      tasks.push(
        (async () => {
          const rig = await model(config);
          if (token !== revision) return;
          artRenderer ??= renderer();
          target.append(artRenderer.view);
          view = target;
          portrait = { config, rig };
          fit();
          observer.observe(view);
          observer.observe(artRenderer.view);
        })(),
      );
    for (const canvas of root.querySelectorAll("canvas[data-skin]")) {

      tasks.push(
        (async () => {
          const owner=canvas.dataset.person?(await loadHero(canvas.dataset.person))?.profile:profile;
          if(token!==revision)return;
          const chibi=owner?.chibi;
          const skin=chibi?.skins?.[canvas.dataset.skin];
          if(!skin)return;
          const rig = await model(
            chibi.variants?.[canvas.dataset.skin] || chibi.base,
            skin,
          );
          if (token !== revision) return;
          spriteRenderer ??= renderer();
          const modelSrc=(chibi.variants?.[canvas.dataset.skin] || chibi.base).src;
          const mythKamael=/kamael\/spine\/side6\.json(?:[?#]|$)/i.test(modelSrc);
          minis.push({ canvas, rig, offsetX:mythKamael?5.5:0 });
        })(),
      );
    }
    const results = await Promise.allSettled(tasks);
    if (token !== revision) return;
    const failure = results.find((r) => r.status === "rejected");
    if (failure) {
      console.warn("Spine", failure.reason);
      root.dispatchEvent(new CustomEvent("stage-error"));
    }
    lastSprite = last = performance.now();
    if (portrait || minis.length) frame = requestAnimationFrame(tick);
  }
  // Своя поза для примерки. Основная анимация в профиле остаётся на месте.
  // Оружие занимает место слота в текущем порядке отрисовки Spine.
  // Desired visible long side in units of chibi height, not screen pixels.
  const weaponRatios = {
    sword1:1.12, sword2:1.55, rifle:1.32, bow:1.15, basket:.72,
    staff:1.48, gauntlet:.55, claw:.74, shield:.88
  };
  const measuredHeights = new WeakMap();
  function previewHeight(rig) {
    if(measuredHeights.has(rig))return measuredHeights.get(rig);
    // Render once at a fixed resolution, excluding the external weapon.
    const size=280, unit=2;
    const sample=document.createElement("canvas");
    sample.width=sample.height=size;
    const context=sample.getContext("2d");
    const {x,y}=rig.position, sx=rig.scale.x, sy=rig.scale.y;
    try{
      spriteRenderer.resize(size,size);
      rig.scale.set(unit,-unit);
      rig.position.set(size/2,size*.75);
      spriteRenderer.render(rig);
      context.drawImage(spriteRenderer.view,0,0);
      const pixels=context.getImageData(0,0,size,size).data;
      const rows=new Uint16Array(size);
      let total=0;
      for(let i=3;i<pixels.length;i+=4){
        if(pixels[i]>=64){rows[Math.floor(i/(size*4))]++;total++}
      }
      if(!total)return 36;
      // Trim sparse effects above the head and below the feet.
      let first=0,last=size-1,trim=total*.01;
      while(trim>=rows[first])trim-=rows[first++];
      trim=total*.01;
      while(trim>=rows[last])trim-=rows[last--];
      const height=Math.max(16,Math.min(76,(last-first+1)/unit));
      measuredHeights.set(rig,height);
      return height;
    }finally{
      rig.scale.set(sx,sy);
      rig.position.set(x,y);
    }
  }

  function weaponMounts(rig,held,settings,mounts){
    const kind=settings.weaponCategory;
    if(!kind || !held || !mounts.length)return mounts;
    if(settings.scale!=null && settings.mounts)
      mounts=mounts.map(m=>({...m,scale:m.scale??settings.scale}));
    const automatic=m=>settings.auto!==false &&
      (m.auto??settings.auto??(m.scale==null));
    if(!mounts.some(automatic))return mounts;
    const w=held.naturalWidth,h=held.naturalHeight;
    if(!w||!h)return mounts;
    const longSide=Math.max(w,h);
    // Transparent padding must not shrink the visible weapon.
    const sample=document.createElement("canvas");
    const ratio=Math.min(1,256/longSide);
    const sw=sample.width=Math.max(1,Math.round(w*ratio));
    const sh=sample.height=Math.max(1,Math.round(h*ratio));
    const ctx=sample.getContext("2d");
    ctx.drawImage(held,0,0,sw,sh);
    const pixels=ctx.getImageData(0,0,sw,sh).data;
    let left=sw,right=-1,top=sh,bottom=-1;
    for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
      if(pixels[(y*sw+x)*4+3]<32)continue;
      left=Math.min(left,x);right=Math.max(right,x);
      top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    if(right<left)return mounts;
    const width=(right-left+1)*w/sw, height=(bottom-top+1)*h/sh;
    const desired=previewHeight(rig)*(weaponRatios[kind]??1);
    const factor=desired/Math.max(width,height);
    return mounts.map(m=>{
      if(!automatic(m))return m;
      // Grip uses local PNG pixels. Other mounts use fractions of 64 Spine units.
      let scale=factor*(settings.gauntletPair?w:longSide)/64;
      if(m.grip){
        const slot=rig.skeleton.findSlot(m.slot||m.bone);
        const bone=rig.skeleton.findBone(m.bone||m.slot)||slot?.bone;
        const mat=bone?.matrix;
        const stretch=mat?Math.max(Math.hypot(mat.a,mat.b),Math.hypot(mat.c,mat.d)):1;
        scale=factor/(stretch>.05?stretch:1);
      }
      return {...m,scale};
    });
  }

  async function preview(box, profile, skin, settings) {
    const config=profile.chibi.variants?.[skin]||profile.chibi.base;
    const rig=await model(config,profile.chibi.skins[skin],settings.loop,"preview");
    const active=()=>box.isConnected && box.closest("dialog[open]");
    if(!active())return;
    spriteRenderer ??= renderer();
    const canvas=document.createElement("canvas"), held=box.querySelector(".held");
    box.prepend(canvas);
    const ctx=canvas.getContext("2d");
    const helmet=settings.helmet?new Image():null;
    if(helmet){
      helmet.src=settings.helmet;
      await helmet.decode();
    }
    let mounts=settings.mounts||[settings];
    const camera=settings.camera;
    let span=camera?.span||settings.span||92, frame12=null;
    if(held){
      await held.decode();
      if(!active())return;
      try{mounts=weaponMounts(rig,held,settings,mounts)}
      catch(error){console.warn("Автомасштаб оружия недоступен",error)}
    }
    let prev=performance.now()-32;
    function update(now){
      if(!active())return;
      if(now-prev>=30){
        const dt=Math.min(.08,(now-prev)/1000);
        prev=now;
        const size=Math.max(1,Math.round(canvas.getBoundingClientRect().height*devicePixelRatio));
        if(canvas.width!==size)canvas.width=canvas.height=size;
        if(spriteRenderer.width!==size)spriteRenderer.resize(size,size);
        rig.update(dt);
        const order=rig.skeleton.drawOrder;
        const cx=camera?.x??(skin==6?.52:.48),cy=camera?.y??settings.baseline??.71;
        const parts=[];
        if(!held&&!frame12&&!camera){
          const b=rig.getLocalBounds();
          if(Number.isFinite(b.width+b.height)){
            span=Math.max(span,-b.x/(cx-.04),(b.x+b.width)/(.96-cx),
              (b.y+b.height)/(cy-.04),-b.y/(.96-cy));
          }
        }
        if(held?.naturalWidth){
          for(const m of mounts){
            const slot=rig.skeleton.findSlot(m.slot||m.bone);
            const bone=rig.skeleton.findBone(m.bone||m.slot)||slot?.bone;
            if(!bone||!slot)throw Error("Spine slot: "+(m.slot||m.bone));
            // Local PNG grip in the animated slot. Keep the camera independent of the blade.
            if(m.grip){
              const {a,b,c,d}=bone.matrix;
              const [dx,dy]=m.shift||[0,0];
              const w=held.naturalWidth*(m.scale??1),h=held.naturalHeight*(m.scale??1);
              const target=m.beforeSlot && rig.skeleton.findSlot(m.beforeSlot);
              const index=m.layer==="front"?order.length:m.layer==="back"?0:order.indexOf(target||slot);
              parts.push({index,x:bone.worldX+dx,y:dy-bone.worldY,
                a:(m.angle??45)*Math.PI/180, matrix:[a,-b,-c,d],
                left:-w*m.grip[0],top:-h*m.grip[1],w,h});
              continue;
            }
            // Для парных кастетов масштаб задаёт ширину одной перчатки.
            const basis=settings.gauntletPair?held.naturalWidth:Math.max(held.naturalWidth,held.naturalHeight);
            const factor=m.scale==null?1:64*m.scale/basis;
            const w=held.naturalWidth*factor,h=held.naturalHeight*factor;
            const x=bone.worldX+64*(m.offsetX||0),y=64*(m.offsetY||0)-bone.worldY;
            const a=(m.bone?Math.atan2(bone.matrix.b,bone.matrix.a):m.followRotation?-(Math.atan2(bone.matrix.b,bone.matrix.a)-m.restAngle*Math.PI/180):0)+(m.angle||0)*Math.PI/180;
            const left=-w*(m.x??.34),top=-h*(m.y??.66);
            if(!camera)for(const dx of [left,left+w])for(const dy of [top,top+h]){
              const u=x+dx*Math.cos(a)-dy*Math.sin(a),v=y+dx*Math.sin(a)+dy*Math.cos(a);
              span=Math.max(span,Math.abs(u)/(u<0?cx-.045:.955-cx),Math.abs(v)/(v<0?cy-.045:.955-cy));
            }
            parts.push({index:m.layer==="front"?order.length:m.layer==="back"?0:order.indexOf(slot),x,y,a,left,top,w,h,flipX:m.flipX});
          }
        }
        if(settings.normalize&&!frame12){
          // Measure visible rows once. Empty Spine regions and floating ornaments
          // must not determine the size of the character on the pedestal.
          rig.scale.set(size/span,-size/span);
          rig.position.set(size*cx,size*cy);
          spriteRenderer.render(rig);
          ctx.drawImage(spriteRenderer.view,0,0);
          const rgba=ctx.getImageData(0,0,size,size).data;
          const rows=new Uint32Array(size);
          let x0=size,x1=0,y0=size,y1=0;
          for(let y=0;y<size;y++)for(let x=0;x<size;x++){
            if(rgba[(y*size+x)*4+3]<45)continue;
            rows[y]++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
          }
          if(y1>y0){
            let top=y1,gap=0;
            for(let y=y1;y>=y0;y--){
              if(rows[y]>1){top=y;gap=0}
              else if(++gap>size*.022&&y1-top>size*.09)break;
            }
            // Centre the grounded body. Detached effects only constrain the safe margins.
            let lo=size,hi=0;
            for(let y=top;y<=y1;y++)for(let x=x0;x<=x1;x++){
              if(rgba[(y*size+x)*4+3]<45)continue;
              lo=Math.min(lo,x);hi=Math.max(hi,x);
            }
            const center=(lo+hi+1)/2;
            const zoom=Math.min(.45*size/(y1-top+1),.745*size/(y1-y0+1),
              .45*size/Math.max(center-x0,x1+1-center));
            frame12={x:.5+(cx-center/size)*zoom,y:.8+(cy-y1/size)*zoom};
            span/=zoom;
          }
          ctx.clearRect(0,0,size,size);
        }
        const unit=size/span;
        rig.scale.set(unit,-unit);
        rig.position.set(size*(frame12?.x??cx),size*(frame12?.y??cy));
        const layers=order.map(s=>rig.slotContainers[s.data.index]);
        const enabled=layers.map((c,i)=>c.renderable&&!(helmet&&/helm|hair|head|face|cloak/i.test(order[i].data.name)));
        ctx.clearRect(0,0,size,size);
        ctx.imageSmoothingEnabled=false;
        let start=0;
        function pass(end){
          layers.forEach((c,i)=>c.renderable=enabled[i]&&i>=start&&i<end);
          spriteRenderer.render(rig);
          ctx.drawImage(spriteRenderer.view,0,0);
          start=end;
        }
        try{
          for(let i=0;i<=order.length;i++){
            if(helmet&&order[i]?.data.name==="[base]head"){
              pass(i);
              start=i+1;
              const bone=order[i].bone;
              ctx.save();
              ctx.translate(rig.x+unit*(bone.worldX-19),rig.y-unit*(bone.worldY+26));
              ctx.scale(32*unit/helmet.width,28*unit/helmet.height);
              if(settings.mask)ctx.clip(new Path2D(settings.mask));
              ctx.drawImage(helmet,0,0);
              ctx.restore();
            }
            for(const part of parts)if(part.index===i){
              if(start<i)pass(i);
              ctx.save();
              ctx.translate(rig.x+unit*part.x,rig.y+unit*part.y);
              if(part.matrix)ctx.transform(...part.matrix,0,0);
              ctx.rotate(part.a);
              if(part.flipX)ctx.scale(-1,1);
              ctx.drawImage(held,part.left*unit,part.top*unit,part.w*unit,part.h*unit);
              ctx.restore();
            }
          }
          if(start<layers.length)pass(layers.length);
        }finally{layers.forEach((c,i)=>c.renderable=enabled[i])}
        canvas.classList.add("ready");
      }
      requestAnimationFrame(update);
    }
    update(performance.now());
  }
  function dress(box,src,settings){
    return preview(box,{chibi:{base:{src,tracks:settings.tracks},skins:{5:settings.skin||"default"}}},5,settings);
  }
  return {mount,fit,preview,dress};
})();
