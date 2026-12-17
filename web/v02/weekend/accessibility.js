// Presentation choices belong to this browser, independently of the current save.
const storageKey = 'solar-friends.accessibility';
const defaults = {scale: '100', text: 'standard', contrast: 'system', motion: 'system'};
let reduced = false;
export const reducedMotion = () => reduced;

export function installAccessibility({holdPause, releasePause, onChange} = {}) {
  const trigger = document.getElementById('accessibility');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const contrast = matchMedia('(prefers-contrast: more)');
  const dialog = document.createElement('dialog');
  dialog.id = 'accessibility-dialog';
  dialog.setAttribute('aria-labelledby', 'accessibility-title');
  dialog.innerHTML = `
    <h2 id="accessibility-title">Accessibility</h2>
    <p>Changes apply immediately to all villages in this browser.</p>
    <form method="dialog">
      <label>
        <span>Interface scale<small>Resize menus and controls. The map stays the same size.</small></span>
        <select name="scale" aria-label="Interface scale">
          <option value="90">90%</option><option value="100">100%</option>
          <option value="110">110%</option><option value="120">120%</option>
        </select>
      </label>
      <label>
        <span>Text size<small>Enlarge labels, controls and reading text.</small></span>
        <select name="text" aria-label="Text size">
          <option value="standard">Standard</option><option value="large">Large</option>
        </select>
      </label>
      <label>
        <span>Contrast<small>Darken text and outlines for easier reading.</small></span>
        <select name="contrast" aria-label="Contrast">
          <option value="system">Use system setting</option>
          <option value="standard">Standard</option><option value="high">High contrast</option>
        </select>
      </label>
      <label>
        <span>Motion<small>Limit menu movement, moving water, wind and rain effects. Village life continues.</small></span>
        <select name="motion" aria-label="Motion">
          <option value="system">Use system setting</option>
          <option value="full">Full motion</option><option value="reduced">Reduced motion</option>
        </select>
      </label>
      <p role="status"></p>
      <div class="dialog-actions">
        <button type="button">Reset to defaults</button>
        <button class="primary-action" type="submit">Done</button>
      </div>
    </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form');
  const fields = form.elements;
  const status = dialog.querySelector('[role=status]');
  const root = document.documentElement;

  function setValues(values) {
    for (const [name, fallback] of Object.entries(defaults)) {
      const select = fields.namedItem(name);
      select.value = typeof values?.[name] === 'string' ? values[name] : fallback;
      if (!select.value) select.value = fallback;
    }
  }
  function apply(notify = true) {
    const {scale, text, contrast: ink, motion: movement} = Object.fromEntries(new FormData(form));
    const high = ink === 'system' ? contrast.matches : ink === 'high';
    reduced = movement === 'system' ? motion.matches : movement === 'reduced';
    root.style.setProperty('--ui-scale', String(Number(scale) / 100));
    root.toggleAttribute('data-scaled', scale !== '100');
    root.toggleAttribute('data-large-text', text === 'large');
    root.toggleAttribute('data-high-contrast', high);
    root.toggleAttribute('data-reduced-motion', reduced);
    status.textContent = [high ? 'High contrast' : 'Standard contrast', reduced ? 'Reduced motion' : 'Full motion'].join(' · ');
    if (notify) onChange?.();
  }
  function load(notify) {
    let stored;
    try { stored = JSON.parse(localStorage.getItem(storageKey)); } catch {}
    setValues(stored);
    apply(notify);
  }
  function save() {
    apply();
    try { localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(new FormData(form)))); }
    catch { status.textContent = 'Changes apply here. Your browser could not save these settings.'; }
  }

  load(false);
  motion.addEventListener('change', () => apply());
  contrast.addEventListener('change', () => apply());
  window.addEventListener('storage', e => { if (e.key === storageKey || e.key === null) load(true); });
  form.onchange = save;
  form.querySelector('[type=button]').onclick = () => { setValues(defaults); save(); };
  let paused;
  trigger.onclick = () => {
    if (dialog.open) return;
    paused = holdPause?.();
    dialog.showModal();
  };
  dialog.onclose = () => releasePause?.(paused);
}
