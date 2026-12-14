// Shows each <select data-segments> as buttons side by side, so every choice is visible and
// takes one tap. The select stays in the page as the single source of the chosen value.
export function installSegments(scope = document) {
  const groups = [...scope.querySelectorAll('select[data-segments]')].map(select => {
    const group = document.createElement('div');
    group.className = 'segments';
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-labelledby', select.getAttribute('aria-labelledby'));
    const buttons = [...select.options].map(option => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option.textContent;
      button.dataset.value = option.value;
      button.setAttribute('role', 'radio');
      button.onclick = () => choose(option.value);
      group.append(button);
      return button;
    });
    function paint() {
      for (const button of buttons) {
        const chosen = button.dataset.value === select.value;
        button.setAttribute('aria-checked', String(chosen));
        button.tabIndex = chosen ? 0 : -1;
      }
    }
    function choose(value) {
      if (select.value === value) return;
      select.value = value;
      select.dispatchEvent(new Event('change', {bubbles: true}));
    }
    group.onkeydown = event => {
      const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
      if (!step) return;
      event.preventDefault();
      event.stopPropagation();
      const next = buttons[(select.selectedIndex + step + buttons.length) % buttons.length];
      choose(next.dataset.value);
      next.focus();
    };
    select.hidden = true;
    select.after(group);
    return {paint};
  });
  const paint = () => { for (const group of groups) group.paint(); };
  // One choice can change another control, such as the same option in the pause menu.
  scope.addEventListener('change', () => queueMicrotask(paint));
  paint();
  return paint;
}
