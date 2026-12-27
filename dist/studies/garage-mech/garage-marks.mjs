import {STICKERS,cosmeticPrice,hasCosmetic} from '../../race-coupes/customization.mjs?v=button-taps-1';
import {drawing,stickerPaths} from '../../race-coupes/graphics.mjs?v=garage-coupes-1';
import {markFit,markSpots,marksForLook,markName} from '../../race-coupes/mark-spots.mjs?v=button-taps-1';

// Side and overhead silhouettes share the same forward direction.
const sideCar = 'M2 15L4 11L12 9L18 4H30L36 9L45 11Q48 12 48 16V19H43Q41 11 36 19H14Q11 11 6 19H2Z';
const upperCar = 'M3 7Q3 4 8 4H43Q48 4 48 9V16Q48 20 43 20H8Q3 20 3 17Z';
const patches = {
  door:'M15 10H34L32 17H16Z', frontFender:'M34 10L44 12L45 15H42Q39 11 36 16H34Z',
  rearFender:'M5 12L13 10H15V16H13Q10 12 7 16H4Z',
  hood:'M35 6H44L46 8V16L44 18H35Z', roof:'M19 6H28V18H19Z',
  rear:'M5 6H9V18H5Z', front:'M44 6L46 8V16L44 18H42V6Z',
};
function placeIcon(spot, open) {
  const side = ['door','frontFender','rearFender'].includes(spot);
  const cabin = side
    ? '<path d="M14 9L19 5H28L34 9Z"/><circle cx="10" cy="19" r="3"/><circle cx="39" cy="19" r="3"/>'
    : '<path d="M13 5V19M19 5V19M28 5V19M35 5V19"/>';
  const patch = open && spot === 'roof' ? 'M10 6H16V18H10Z' : patches[spot];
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
      const pressed = id === 'none' ? !selected : id === selected;
      return `<button class="mark-choice" data-action="look" data-value="${id}" aria-pressed="${pressed}" aria-label="${id==='none'?'비우기':label}${owned?'':' · '+price+' C'}" title="${label}">${drawing(stickerPaths[id])}${id==='none'?'<small>비우기</small>':owned?'':`<small>${price} C</small>`}</button>`;
    }).join('');
    const price=trying && cosmeticPrice('sticker',trying);
    options = `<div class="mark-choices" aria-label="스티커 고르기">${stickers}</div><div class="mark-actions">${trying
      ? order({owned:false,price},save.coins,{buyAction:'buy-look'})
      : sizes(car,spot,mark?.kind==='number' ? null : mark)}${notice?`<small role="status">${notice}</small>`:''}</div>`;
  }
  return `<section class="parts panel look-panel mark-panel" data-group="${group}">${header}${places(save,marks,spot)}${options}</section>`;
}

