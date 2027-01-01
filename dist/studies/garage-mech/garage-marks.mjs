import {STICKERS,cosmeticPrice,hasCosmetic} from '../../race-coupes/customization.mjs?v=canyon-impact-1';
import {drawing,stickerPaths} from '../../race-coupes/graphics.mjs?v=garage-coupes-1';
import {markFit,markSpots,marksForLook,markName} from '../../race-coupes/mark-spots.mjs?v=english-1';

// Side and overhead silhouettes share the same forward direction.
const sideCar = 'M2 15L4 11L12 9L18 4H30L36 9L45 11Q48 12 48 16V19H43Q41 11 36 19H14Q11 11 6 19H2Z';
const upperCar = 'M3 7Q3 4.500 6 4.300L15 3.500H35L43 4.800Q48 7.500 48 12T43 19.200L35 20.500H15L6 19.700Q3 19.500 3 17Z';
const patches = {
  door:'M15 10H34L32 17H16Z', frontFender:'M34 10L44 12L45 15H42Q39 11 36 16H34Z',
  rearFender:'M5 12L13 10H15V16H13Q10 12 7 16H4Z',
  hood:'M35.500 5.800L41 6.500Q43.500 9 43.500 12T41 17.500L35.500 18.200Z', roof:'M18.500 7H27.500V17H18.500Z',
  rear:'M4 6.500H9.500V17.500H4Z', front:'M41.500 5Q47.700 7.500 47.700 12T41.500 19Q45 15.500 45 12T41.500 5Z',
};
function placeIcon(spot, open) {
  const side = ['door','frontFender','rearFender'].includes(spot);
  const cabin = side
    ? '<path d="M14 9L19 5H28L34 9Z"/><circle cx="10" cy="19" r="3"/><circle cx="39" cy="19" r="3"/>'
    : '<path class="diagram-wheels" d="M8 1.500H15V4.500H8ZM8 19.500H15V22.500H8ZM35 1.800H42V5H35ZM35 19H42V22.200H35Z"/><path d="M28.500 7L34 5.600Q35 12 34 18.400L28.500 17ZM17.500 7L12.500 6.200V17.800L17.500 17ZM18.500 5.900L27.500 5.900L29.500 5.100H17ZM18.500 18.100H27.500L29.500 18.900H17Z"/>';
  const patch = open && spot === 'roof' ? 'M9 6.500H17V17.500H9Z' : patches[spot];
  return `<svg class="mark-diagram" viewBox="0 0 50 24" aria-hidden="true"><path class="diagram-shell" d="${side ? sideCar : upperCar}"/><g class="diagram-trim">${cabin}</g><path class="diagram-spot" d="${patch}"/></svg>`;
}

const numeral = value => value == null ? '' : String(value).padStart(2,'0');
function attached(mark, number) {
  if (!mark) return '';
  return `<span class="mark-attached"${mark.kind === 'number' ? ' data-number' : ''}>${mark.kind === 'number' ? numeral(number) : drawing(stickerPaths[mark.kind])}</span>`;
}

function places(save, marks, current) {
  const {car} = save, {number} = save.livery[car];
  return `<nav class="mark-spots" aria-label="붙일 자리">${markSpots(car,marks).map(spot => {
    const label = markName(car,spot), mark = marks[spot];
    const currentMark = mark?.kind === 'number' ? '번호 '+numeral(number) : STICKERS[mark?.kind];
    return `<button data-action="mark-spot" data-value="${spot}" aria-pressed="${spot===current}" aria-label="${label}${currentMark ? ' · '+currentMark : ''}">${placeIcon(spot,car==='coupe-s')}${attached(mark,number)}<span>${label}</span></button>`;
  }).join('')}</nav>`;
}

function sizes(car, spot, mark) {
  if (!mark || !markFit(car, spot)?.[5]) return '';
  return `<div class="mark-sizes" aria-label="크기">${[['normal','보통'],['large','크게']].map(([id,label]) =>
    `<button data-action="mark-size" data-value="${id}" aria-pressed="${mark.size===id}">${label}</button>`).join('')}</div>`;
}

export function markPanel(save, group, spot, trying, notice, order) {
  const {car} = save, look = save.livery[car], marks = marksForLook(look, car);
  const mark = marks[spot], name = markName(car,spot);
  const header = `<div class="mark-heading"><h2>${spot ? name : '붙일 자리 고르기'}</h2>${trying ? '<small>미리 보는 중</small>' : ''}</div>`;
  let options = '';
  if (spot && group === 'number') {
    const worn = mark?.kind === 'number';
    options = `<div class="mark-controls">
      <div class="look-number"><button data-action="adjust" data-value="-1" aria-label="번호 줄이기">−</button><input type="text" inputmode="numeric" pattern="[0-9]{1,2}" maxlength="2" aria-label="차 번호" placeholder="07" value="${numeral(look.number)}"><button data-action="adjust" data-value="1" aria-label="번호 늘리기">＋</button></div>
      <button class="${worn?'':'primary'}" data-action="mark-number">${worn?'번호 떼기':'번호 붙이기'}</button>
    </div>${sizes(car,spot,worn ? mark : null)}`;
  }
  if (spot && group === 'sticker') {
    const selected = trying ?? mark?.kind;
    const choices = markFit(car,spot) ? STICKERS : {none:STICKERS.none};
    const stickers = Object.entries(choices).map(([id,label])=>{
      const owned = hasCosmetic(save,'sticker',id), price = cosmeticPrice('sticker',id);
      if(id==='tracks'&&!owned)return `<button class="mark-choice" data-action="look" data-value="tracks" aria-pressed="${trying==='tracks'}" aria-label="모래 발자국 · 스피드 링 완주">${drawing(stickerPaths.tracks)}<small>완주</small></button>`;
      const pressed = id === 'none' ? !selected : id === selected;
      return `<button class="mark-choice" data-action="look" data-value="${id}" aria-pressed="${pressed}" aria-label="${id==='none'?'비우기':label}${owned?'':' · '+price+' C'}" title="${label}">${drawing(stickerPaths[id])}${id==='none'?'<small>비우기</small>':owned?'':`<small>${price} C</small>`}</button>`;
    }).join('');
    const price=trying && cosmeticPrice('sticker',trying);
    options = `<div class="mark-choices" aria-label="스티커 고르기">${stickers}</div><div class="mark-actions">${trying
      ? trying==='tracks' ? '<small role="status">스피드 링을 완주하면 받아요.</small>' : order({owned:false,price},save.coins,{buyAction:'buy-look'})
      : sizes(car,spot,mark?.kind==='number' ? null : mark)}${notice?`<small role="status">${notice}</small>`:''}</div>`;
  }
  return `<section class="parts panel look-panel mark-panel" data-group="${group}">${header}${places(save,marks,spot)}${options}</section>`;
}

