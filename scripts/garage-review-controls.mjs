export function garageControls(frame) {
  const root = () => frame.contentDocument.getElementById('new-garage')?.shadowRoot;
  const find = (name, value) => root()?.querySelector('[data-action="' + name + '"]' +
    (value === undefined ? '' : '[data-value="' + value + '"]'));
  function action(name, value) {
    if (name === 'car' && !find(name,value)) {
      if (!find('screen','cars')) action('screen','home');
      action('screen','cars');
    }
    const button = find(name, value);
    if (!button || button.disabled) throw new Error('Garage control unavailable: ' + [name, value].filter(Boolean).join(' '));
    button.click();
  }
  return {root, find, action};
}

export function sameRecord(left, right) {
  const serialize = record => JSON.stringify(record, (_, value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey)));
  });
  return serialize(left) === serialize(right);
}
