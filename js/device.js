// Звук, вибрация и экран, который не гаснет.
let audio;
let lock;

/** Телефоны разрешают звук только после касания, поэтому вызываем при каждом нажатии. */
export function unlockSound() {
  try {
    audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume();
  } catch { /* звука нет, останется вибрация и экран */ }
}

export function signal() {
  if (navigator.userActivation?.hasBeenActive ?? true) navigator.vibrate?.([200, 100, 200]);
  if (audio?.state !== 'running') return;
  for (const [at, hz] of [[0, 660], [0.22, 880]]) {
    const osc = audio.createOscillator();
    const vol = audio.createGain();
    const t = audio.currentTime + at;
    osc.frequency.value = hz;
    vol.gain.setValueAtTime(0.0001, t);
    vol.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
    vol.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(vol).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.22);
  }
}

/** Просим телефон не стирать данные, когда мало места. */
export const keepData = () => { navigator.storage?.persist?.().catch(() => {}); };

/** Отдать файл: на телефоне через «Поделиться», на компьютере скачиванием. false - передумали. */
export async function giveFile(name, text) {
  const file = new File([text], name, { type: 'text/plain' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if (e.name === 'AbortError') return false;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}

/** Выбрать файл и прочитать его как текст. null - передумали. */
export function takeFile() {
  return new Promise((done) => {
    const input = document.createElement('input');
    Object.assign(input, { type: 'file', accept: '.txt,.json,text/plain,application/json', hidden: true });
    input.dataset.role = 'backup-file';
    const finish = (value) => { input.remove(); done(value); };
    input.onchange = () => input.files[0]?.text().then(finish, () => finish(''));
    input.oncancel = () => finish(null);
    document.querySelector('input[data-role="backup-file"]')?.remove();
    document.body.append(input);
    input.click();
  });
}

export async function keepAwake(on) {
  try {
    if (on && !lock && document.visibilityState === 'visible') {
      lock = 'wait';
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } else if (!on && lock?.release) {
      await lock.release();
      lock = null;
    }
  } catch {
    lock = null; // не поддерживается или экономия заряда
  }
}
