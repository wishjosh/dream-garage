// Original garage part illustrations, based on the 2026-12-09 tuning sketch.
const accent = 'var(--garage-gold)';

function engine(stacks, turbo = false) {
  const intake = Array.from({length:stacks}, (_, index) => {
    const x = 39 + index * 42 / (stacks - 1);
    return `<path d="M${x-3} 42V28h6v14m-8-15h10"/>`;
  }).join('');
  return `<rect x="24" y="58" width="72" height="38" rx="6" fill="var(--garage-glass)"/>
    <rect x="30" y="42" width="60" height="16" rx="4"/><g stroke="${accent}">${intake}</g>
    <circle cx="36" cy="80" r="9"/><circle cx="36" cy="80" r="2.5"/><circle cx="58" cy="84" r="6"/>
    <path d="M36 71l22 7m-22 11 22 1m38-24h8q6 0 6 6v18m-14-12h4q4 0 4 4v8M72 70h16m-16 6h16m-16 6h10"/>
    ${turbo ? `<g stroke="${accent}"><path d="M24 69h-8a10 10 0 1 1 7-16l5 2"/><circle cx="15" cy="59" r="5"/><path d="m12 56 6 6m0-6-6 6"/></g>` : ''}`;
}

function radial(count, mark) {
  return Array.from({length:count}, (_, i) =>
    `<g transform="rotate(${360*i/count} 60 60)">${mark}</g>`).join('');
}

function tire(grip) {
  const tread = grip ? '<path d="m56 12 6 5-4 6"/>' : '<path d="m57 12 4 6"/>';
  return `<circle cx="60" cy="60" r="51"/><circle cx="60" cy="60" r="${grip ? 35 : 39}"/>
    <circle cx="60" cy="60" r="${grip ? 22 : 27}"/><circle cx="60" cy="60" r="${grip ? 25 : 30}" opacity=".55"/>
    <g stroke="${accent}">${radial(grip ? 34 : 18,tread)}</g>`;
}

function brake(sport) {
  return `<circle cx="60" cy="60" r="47"/><circle cx="60" cy="60" r="43" opacity=".5"/>
    <circle cx="60" cy="60" r="18"/><circle cx="60" cy="60" r="7"/>
    ${radial(5,'<circle cx="60" cy="47" r="1.4"/>')}
    ${sport ? radial(12,'<circle cx="60" cy="26" r="1.7"/><circle cx="65" cy="32" r="1.4"/>') : ''}
    <path stroke="${accent}" fill="var(--garage-glass)" d="${sport
      ? 'M81 11a53 53 0 0 1 31 61l-19-5a34 34 0 0 0-20-38zM85 21q12 10 17 25'
      : 'M93 21a51 51 0 0 1 16 28l-12 4a39 39 0 0 0-12-23z'}"/>`;
}

const drawings = {
  'engine-stock': engine(3), 'engine-sprint': engine(4), 'engine-gt': engine(4,true),
  'tires-stock': tire(false), 'tires-grip': tire(true),
  'tires-dirt': tire(false)+radial(16,'<path d="M52 16l6-7 7 7" stroke-width="4"/>'),
  'brakes-stock': brake(false), 'brakes-sport': brake(true),
};

export function partDrawing(id) {
  const body = drawings[id];
  return body ? `<svg aria-hidden="true" viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>` : '';
}
