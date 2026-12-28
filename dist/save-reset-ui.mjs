import {applyImport, applyRestore, hasProgress, prepareReset, prepareRestore} from './save-transfer.mjs?v=speed-ring-verge-1';
import {medalCount} from './course-medals.mjs?v=speed-ring-verge-1';

const won = save => '상금 ' + save.coins.toLocaleString('ko-KR') + ' C · 완주 ' + save.races.toLocaleString('ko-KR') + '회 · 메달 ' + medalCount(save.medals) + '개';

// One dialog: it asks before starting over, and offers the kept record back while the garage is still empty.
export function installSaveReset({onSaveChanged}) {
  const $ = id => document.getElementById(id), dialog = $('save-reset');
  let reset = null, undo = null;

  function show({title, text, note = '', close = '닫기'}) {
    $('save-reset-title').textContent = title;
    $('save-reset-text').textContent = text;
    $('save-reset-note').textContent = note;
    $('save-reset-close').textContent = close;
    $('save-reset-go').hidden = !reset;
    $('save-reset-undo').hidden = !undo;
  }
  function keptRecord() {
    try {
      const kept = prepareRestore(localStorage);
      return hasProgress(kept.save) ? kept : null;
    } catch { return null; }
  }
  function showEmpty(title) {
    reset = null; undo = keptRecord();
    show({title, text: undo ? '초기화하거나 바꾸기 전 기록(' + won(undo.save) + ')을 보관하고 있어요.' : '지울 기록이 없어요.',
      note: undo ? '실수였다면 지금 되돌릴 수 있어요.' : ''});
  }
  function failed() {
    reset = undo = null;
    show({title: '기록을 바꾸지 못했어요', text: '게임을 새로고침한 뒤 다시 해 주세요.'});
  }
  function refresh() {
    try {
      const prepared = prepareReset(localStorage), now = prepared.current.save;
      if (now && !hasProgress(now)) return showEmpty('지금은 처음 상태예요');
      reset = prepared; undo = null;
      show({title: '처음부터 다시 할까요?', close: '취소',
        text: (now ? won(now) + '를 비롯해 ' : '') + '산 부품, 꾸미기, 최고 기록과 컵 우승이 모두 지워져요.',
        note: '조작과 화면 설정은 그대로예요. 지금 기록은 따로 보관해 둬요. 바로 되돌리거나 나중에 ‘저장 기록 옮기기’에서 되살릴 수 있어요.'});
    } catch { failed(); }
  }
  function apply(change, done) {
    let result;
    try { result = change(); } catch { failed(); return; }
    onSaveChanged(result.save);
    done();
    $('save-reset-title').focus();
  }

  $('save-reset-open').onclick = () => { refresh(); dialog.showModal(); };
  $('save-reset-close').onclick = () => dialog.close();
  $('save-reset-go').onclick = () => reset && apply(() => applyImport(localStorage, reset), () => showEmpty('처음 상태로 바꿨어요'));
  $('save-reset-undo').onclick = () => undo && apply(() => applyRestore(localStorage, undo), () => {
    const back = undo.save;
    reset = undo = null;
    show({title: '이전 기록으로 되돌렸어요', text: won(back)});
  });
}
