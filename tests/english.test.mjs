import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import '../dist/english.js';
import {ASSET_VERSION} from '../dist/race-coupes/catalog.mjs';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const read = name => readFileSync(join(root, name), 'utf8');
const {say, words, rules, missing} = globalThis.dreamEnglish;
const HANGUL = /[가-힣]/;

// Korean that never reaches the screen: measurements, plans of the track and reasons kept for tests.
const UNSEEN = new Set(['studies/circuit-elevation/data.mjs', 'studies/circuit-elevation/layout.mjs', 'studies/circuit-elevation/performance.mjs',
  'studies/circuit-elevation/pit.mjs', 'studies/circuit-elevation/physics.mjs', 'studies/circuit-elevation/trackside.mjs', 'studies/course-geometry/performance.mjs',
  'speed-feel-effects.mjs', 'marina-city/light-trial.mjs', 'assets/ui/dream-garage-skid.svg', 'credits.html', 'manifest.webmanifest', 'manifest-android.webmanifest', 'english.js']);
const PAINTED = ['body[data-controls-design] #hud #map-open:after'];
function files(dir) {
  return readdirSync(dir, {withFileTypes: true}).flatMap(entry => entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]);
}

test('every Korean text in the game has an English one', () => {
  // A piece is known as a whole text, or as a part of a sentence that a rule puts together.
  const parts = rules.map(([pattern]) => pattern.source.replace(/\\/g, '')).join('\n');
  const lost = [], known = text => !HANGUL.test(text) || Object.hasOwn(words, text) || parts.includes(text) || !HANGUL.test(say(text)) || !HANGUL.test(say(text + ' 0'));
  for (const path of files(root).filter(f => /\.(?:mjs|html|svg)$/.test(f))) {
    const name = relative(root, path).replace(/\\/g, '/');
    if (UNSEEN.has(name)) continue;
    const source = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '')
      .split('\n').map(line => line.replace(/(^|\s)\/\/.*$/, '')).join('\n').replace(/\/[^/\s]*[ (]?\(?[^/\n]*[가-힣][^/\n]*\/(?=[,.]) *(?:''|test)?/g, '');
    for (const piece of source.split(/['"`<>{}$|\n]|\\n/)) {
      if (!HANGUL.test(piece)) continue;
      const text = piece.replace(/^[\s·+(),.:]+|[\s·+(]+$/g, '').replace(/^C(?=[ 를])[\s·]*/, '');
      if (!Object.hasOwn(words, text) && !text.split(' · ').every(known)) lost.push(name + ': ' + text);
    }
  }
  assert.deepEqual(lost, []);
  missing.clear();
});

test('Korean painted by a style sheet is painted in English too', () => {
  const painted = files(root).filter(f => f.endsWith('.css')).flatMap(path => [...readFileSync(path, 'utf8').matchAll(/([^{}]+)\{[^{}]*content:\s*['"][^'"]*[가-힣][^{}]*\}/g)].map(m => m[1].trim()));
  // Each of these has its own rule in english.js.
  assert.deepEqual(painted, PAINTED);
  // A rule that finds an element by its Korean name loses it in English.
  for (const path of files(root).filter(f => f.endsWith('.css'))) assert.doesNotMatch(readFileSync(path, 'utf8'), /\[[a-z-]+[*^$~|]?=['"]?[^\]]*[가-힣]/, path);
});

test('no English text is left with Korean in it', () => {
  for (const [korean, english] of Object.entries(words)) if (korean !== '한국어') assert.doesNotMatch(english, HANGUL, korean);
  assert.doesNotMatch(read('credits-en.html') + read('manifest-en.webmanifest') + read('manifest-en-android.webmanifest'), HANGUL);
});

test('texts made of names and numbers come out whole', () => {
  const pairs = {
    '클럽 서킷 불러오는 중 · 투어 1 · 네덜란드 들판 · 오전': 'Loading Club Circuit · Tour 1 · Dutch fields · Morning',
    '1위': '1st', '2위': '2nd', '3위': '3rd', '8위': '8th', '11위': '11th', '1위 10 · 2위 6': '1st 10 pts · 2nd 6 pts',
    '클럽 서킷 · 드리프트 · 입문': 'Club Circuit · Drift · Rookie',
    '이 차의 최고 기록보다 1.20초 빨랐어요. 드리프트 3번 · 부스터 1번': '1.20 s faster than this car’s best. 3 drifts · 1 boost',
    '★ 금메달 획득!': '★ Gold medal won!', '▲ 동메달 보유 · 은메달까지 1.5초': '▲ Bronze medal · 1.5 s to silver',
    '경주 400 + 메달 100 + 컵 우승 500': 'Race 400 + Medal 100 + Cup win 500',
    '루키 레드 + 500 C': 'Rookie Red + 500 C', '앞·왼쪽 손상': 'Front, left damage', '거울·뒷날개 떨어짐': 'Mirror, rear wing lost',
    '왼쪽 고치기 120 C': 'Repair left, 120 C', '모두 고치기 120 C · 40 C 부족': 'Repair all 120 C · Need 40 C more',
    ' 루키 컵 우승': ' Win Rookie Cup', '루키 컵 우승 보상': 'Rookie Cup prize', '슈퍼카 · 해치 컵 우승!': 'Supercar · Hatch Cup winner!',
    '스프린트 엔진 · 800 C': 'Sprint engine · 800 C', '접지 +18% · 코너에서 더 든든하게': 'Grip +18% · surer in corners',
    '내 차 · 7번 · 민트 팀': 'My car · No. 7 · Team Mint', '루키 컵 · 2/3경기 종합 순위': 'Rookie Cup · Overall after race 2/3',
    '1.23초 · 0.12초 빨랐어요': '1.23 s · 0.12 s ahead', '딱!, 좋아!, 늦었어': 'Perfect!, Good!, Late',
    '소리를 냈어요. 안 들리면 음량·이어폰을 확인해 주세요. (번호 R110)': 'Sound played. If you heard nothing, check the volume and earphones. (code R110)',
    '초기화하거나 바꾸기 전 기록(상금 1,200 C · 완주 5회 · 메달 3개)을 보관하고 있어요.': 'A backup from before the change is kept (Money 1,200 C · Races finished: 5 · Medals 3).',
    '우승 루키 컵 · 클럽 컵': 'Won: Rookie Cup · Club Cup', '진행 중 루키 컵 1/3 · 해치 컵 2/3': 'In progress: Rookie Cup 1/3 · Hatch Cup 2/3',
  };
  for (const [korean, english] of Object.entries(pairs)) assert.equal(say(korean), english);
  assert.equal(say('0:42.10'), '0:42.10');
  assert.deepEqual([...missing], []);
});

test('only a page that asks for English gets it', () => {
  const script = [...read('index.html').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('english.js'));
  const open = (search, kept) => {
    const page = {written: '', link: 'manifest.webmanifest?v=1', lang: 'ko'};
    const link = {getAttribute: () => page.link, set href(value) { page.link = value; }};
    runInNewContext(script, {URLSearchParams, location: {search},
      localStorage: {getItem() { if (kept === undefined) throw Error('blocked'); return kept; }},
      document: {documentElement: {set lang(value) { page.lang = value; }}, querySelector: () => link, write: text => { page.written += text; }}});
    return page;
  };
  for (const page of [open('', null), open('', undefined), open('', 'ko'), open('?lang=ko', 'en'), open('?lang=xx', null), open('?lang=en&launch=garage', 'ko')]) assert.deepEqual(page, {written: '', link: 'manifest.webmanifest?v=1', lang: 'ko'});
  for (const page of [open('?lang=en', null), open('?lang=en', 'ko'), open('?course=park', 'en'), open('?lang=en', undefined),
    open('?lang=en&launch=garage', null), open('?lang=en&launch=garage', undefined), open('?launch=garage', 'en')]) {
    assert.equal(page.lang, 'en');
    assert.equal(page.link, 'manifest-en.webmanifest?v=1');
    assert.ok(page.written.includes('./english.js?v=' + ASSET_VERSION));
  }
});

test('the English home-screen entries differ only in their language', () => {
  for (const name of ['manifest', 'manifest-android']) {
    const korean = JSON.parse(read(name + '.webmanifest')), english = JSON.parse(read(name.replace('manifest', 'manifest-en') + '.webmanifest'));
    assert.deepEqual({...english, name: korean.name, short_name: korean.short_name, lang: 'ko', start_url: korean.start_url}, korean);
    assert.equal(english.start_url, korean.start_url.replace('?', '?lang=en&'));
  }
});
