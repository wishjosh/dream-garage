import {ENDING_DURATION, ENDING_FINALE, endingCups} from './cup-ending-rules.mjs?v=songdo-garden-1';

const photoName = 'dream-garage';
// The button that opens the scene lies under Skip, so a double tap would end the first win at once.
const SKIP_AFTER = 1000;

function photoFile(source, carName, cupName, date) {
  const picture = document.createElement('canvas');
  const {width:w,height:h} = source;
  const unit = Math.min(w,h);
  const footer = Math.round(unit*.25);
  picture.width = w;
  picture.height = h+footer;
  const ctx = picture.getContext('2d');
  ctx.drawImage(source,0,0);
  ctx.fillStyle = '#0a0a11';
  ctx.fillRect(0,h,w,footer);
  const x = w/2;
  ctx.textAlign = 'center';
  const text = (value,y,size,color,face) => {
    ctx.font = `${face==='Chakra Petch'?700:400} ${Math.round(unit*size)}px "${face}", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(value,x,h+footer*y,w-unit*.12);
  };
  text('드림 개러지',.27,.045,'#ffd19b','Black Han Sans');
  text(carName+' · '+cupName+' 우승!',.60,.069,'#f6eee5','Do Hyeon');
  text(date,.83,.036,'#c8b6aa','Chakra Petch');
  return new Promise(resolve=>picture.toBlob(resolve,'image/jpeg',.94));
}

const localDate = date => [date.getFullYear(),date.getMonth()+1,date.getDate()]
  .map(value=>String(value).padStart(2,'0')).join('-');

function offerDownload(file, url) {
  const link = document.createElement('a');
  if (!('download' in link)) return false;
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  try { link.click(); return true; }
  finally { link.remove(); }
}

export function installCupEnding(root, {renderer, makeModel, rigAssets, returnToGarage, fanfare}) {
  const canvas = root.querySelector('canvas'), skip = root.querySelector('.ending-skip');
  const title = root.querySelector('#ending-title'), name = root.querySelector('#ending-car');
  const photo = root.querySelector('#ending-photo');
  const back = root.querySelector('#ending-garage'), fallback = root.querySelector('.ending-fallback');
  const status = root.querySelector('.ending-status'), preview = root.querySelector('.ending-preview');
  const picture = preview.querySelector('img');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(orientation: portrait)');
  let current, frame = 0, timer = 0;

  function clearPhoto(session) {
    if (session.url) URL.revokeObjectURL(session.url);
    session.url = null;
    session.file = null;
    photo.disabled = true;
    preview.hidden = true;
    picture.removeAttribute('src');
  }

  function close() {
    if (!current) return;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    clearPhoto(current);
    const session = current;
    current = null;
    root.hidden = true;
    session.stopSound?.();
    session.stage?.dispose();
  }

  function failed(session) {
    if (current!==session) return;
    session.failed = true;
    delete root.dataset.sceneReady;
    fallback.hidden = false;
    canvas.hidden = true;
    if (!session.file) status.textContent = '사진을 만들지 못했어요.';
    finish(session);
  }

  function paintFinal(session) {
    if (!session.stage || session.failed) return;
    try {
      session.stage.final();
    } catch {
      failed(session);
      return;
    }
    if ((session.file && session.photoPortrait===portrait.matches) || session.makingPhoto) return;
    session.makingPhoto = true;
    // Paint the result before the one larger WebGL render and JPEG encode.
    requestAnimationFrame(()=>requestAnimationFrame(async()=>{
      if (session!==current || session.failed) return;
      const photoPortrait = portrait.matches;
      try {
        const blob = await photoFile(session.stage.photo(),session.carName,session.cups[0].name,session.date);
        if (session!==current) return;
        if (!blob) throw Error('Could not create JPEG');
        clearPhoto(session);
        session.photoPortrait = photoPortrait;
        session.file = new File([blob],photoName+'-'+session.date+'.jpg',{type:'image/jpeg'});
        session.url = URL.createObjectURL(blob);
        photo.disabled = false;
        status.textContent = '';
      } catch {
        if (session===current) status.textContent = '사진을 만들지 못했어요.';
      } finally {
        session.makingPhoto = false;
        if (session===current && photoPortrait!==portrait.matches) paintFinal(session);
      }
    }));
  }

  function finish(session) {
    if (current!==session || session.finished) return;
    session.finished = true;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    root.dataset.finished = '';
    skip.hidden = true;
    root.querySelector('.ending-controls').hidden = false;
    title.focus({preventScroll:true});
    paintFinal(session);
  }

  function animate(session) {
    const tick = now => {
      if (session!==current || session.finished) return;
      const elapsed = now-session.started;
      if (elapsed>=ENDING_DURATION) return finish(session);
      const gap = now-(session.lastFrame ?? now);
      session.lastFrame = now;
      try { session.stage.draw(Math.max(0,elapsed),gap); }
      catch { failed(session); return; }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  // A slow phone delivers the second tap late, so compare when the finger touched.
  function skipScene(){ current.stopSound?.(); finish(current); }
  skip.onclick = event => { if (current && event.timeStamp-current.started>=SKIP_AFTER) skipScene(); };
  back.onclick = () => {
    try { close(); }
    finally { returnToGarage(); }
  };
  photo.onclick = async () => {
    const session = current;
    const file = session?.file, url = session?.url;
    if (!file || !url || session.sharing) return;
    session.sharing = true;
    const share = {files:[file]};
    const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
    try {
      try {
        if (iOS && navigator.canShare?.(share) && navigator.share) {
          await navigator.share(share);
          return;
        }
      } catch (error) {
        if (error.name==='AbortError') return;
      }
      if (current!==session) return;
      try {
        if (offerDownload(file,url)) {
          // iOS can accept a download click without creating a file.
          if (!iOS) return;
        }
      } catch {
        // The image below can still be saved from the browser's own image menu.
      }
      picture.src = url;
      preview.hidden = false;
      preview.querySelector('button').focus({preventScroll:true});
    } finally {
      session.sharing = false;
    }
  };
  preview.querySelector('button').onclick = () => { preview.hidden = true; photo.focus(); };
  root.addEventListener('keydown',event=>{
    if (event.key!=='Escape') return;
    if (!preview.hidden) preview.querySelector('button').click();
    else if (current && !current.finished) skipScene();
  });
  renderer.domElement.addEventListener('webglcontextlost',()=>{ if (current) failed(current); });
  addEventListener('resize',()=>{ if (current?.finished) paintFinal(current); });

  return {
    open({car, carName, look, featured, won, image, firstWin}) {
      const cups = endingCups(won,featured);
      if (!cups.length) return false;
      close();
      const finale = (featured===ENDING_FINALE||featured==='drift-master') && firstWin;
      const session = {cups,carName,date:localDate(new Date()),started:performance.now()};
      current = session;
      canvas.hidden = false;
      fallback.hidden = true;
      fallback.querySelector('img').src = image;
      root.hidden = false;
      delete root.dataset.finished;
      skip.hidden = false;
      root.querySelector('.ending-controls').hidden = true;
      title.textContent = finale ? '마지막 컵까지 우승했어요!' : cups[0].name+' 우승!';
      name.textContent = carName;
      status.textContent = '';
      skip.focus({preventScroll:true});
      try { session.stopSound = fanfare(); }
      catch { /* The stage is still usable if the device cannot play the fanfare. */ }
      timer = setTimeout(()=>finish(session),ENDING_DURATION);
      if (motion.matches) finish(session);
      void import('./cup-ending-stage.mjs?v=songdo-garden-1').then(async ({createEndingStage})=>{
        const build = await makeModel(car,look);
        if (current!==session || session.failed) return;
        const model = build();
        try { session.stage = createEndingStage(canvas,{renderer,model,rigAssets,car,cups,finale}); }
        catch (error) { model.dispatchEvent({type:'release'}); throw error; }
        if (session.finished) paintFinal(session);
        else animate(session);
      }).catch(()=>failed(session));
      return true;
    },
    close,
  };
}
