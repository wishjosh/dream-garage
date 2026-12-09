export function garageControls(frame) {
  const root = () => frame.contentDocument.getElementById('new-garage')?.shadowRoot;
  const find = (name, value) => root()?.querySelector('[data-action="' + name + '"]' +
    (value === undefined ? '' : '[data-value="' + value + '"]'));
  async function settled() {
    const layer = frame.contentDocument.querySelector('#tap-progress');
    const deadline = performance.now() + 35000;
    while (layer?.isConnected && !layer.hidden && frame.contentDocument === layer.ownerDocument) {
      if (performance.now() >= deadline) throw Error('Menu transition timed out');
      await new Promise(resolve => setTimeout(resolve, 16));
    }
  }
  async function action(name, value) {
    if (name === 'car' && !find(name,value)) {
      if (!find('screen','cars')) await action('screen','home');
      await action('screen','cars');
    }
    const button = find(name, value);
    if (!button || button.disabled) throw new Error('Garage control unavailable: ' + [name, value].filter(Boolean).join(' '));
    button.click();
    await settled();
  }
  return {root, find, action, settled};
}

export function sameRecord(left, right) {
  const serialize = record => JSON.stringify(record, (_, value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey)));
  });
  return serialize(left) === serialize(right);
}
