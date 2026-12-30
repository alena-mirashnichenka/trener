// Установка на экран телефона и работа без интернета.
let prompt = null; // Android сам предлагает установку, мы только показываем кнопку
let changed = () => {};

const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const isAndroid = () => /Android/.test(navigator.userAgent);

export function watchInstall(onChange) {
  changed = onChange;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; changed(); });
  window.addEventListener('appinstalled', () => { prompt = null; changed(); });
  // На компьютере разработчика память отключена, чтобы сразу видеть правки.
  if (!('serviceWorker' in navigator)) return;
  if (window.location.protocol !== 'https:' && !window.location.search.includes('pwa')) return;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }).catch(() => {});
}

/** Подсказка, как установить. Пусто, если уже установлено или это компьютер. */
export function installCard() {
  if (installed()) return '';
  if (isIphone()) {
    return `<section class="card"><h2>Сначала поставь на экран «Домой»</h2>
      <ol class="list"><li>Открой эту страницу в Safari.</li><li>Нажми «Поделиться» (квадрат со стрелкой). Если его не видно, он внутри кнопки «•••».</li>
        <li>Выбери «На экран «Домой»» и нажми «Добавить».</li><li>Дальше открывай приложение значком.</li></ol>
      <p class="muted">Анкету заполняй уже там: iPhone хранит данные Safari и значка отдельно.</p></section>`;
  }
  if (prompt) {
    return `<section class="card"><h2>Поставь на экран телефона</h2><p>Будет открываться значком и работать без интернета.</p>
      <button class="plain" data-act="install" data-key="install">Установить</button></section>`;
  }
  if (isAndroid()) {
    return `<section class="card"><h2>Поставь на экран телефона</h2>
      <p>Открой эту страницу в Chrome, нажми «⋮» вверху и выбери «Добавить на главный экран» или «Установить приложение».</p></section>`;
  }
  return '';
}

export async function install() {
  const e = prompt;
  prompt = null;
  await e?.prompt();
}
