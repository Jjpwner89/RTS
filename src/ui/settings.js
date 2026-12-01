// Sound, music and the picture setting, as the pause menu and the title screen show them: two textured sliders
// (the approved mock-up) and one small line for the picture. audio.js keeps the volumes, look.js the picture.
import { audio } from '../audio.js';
import { look, QUALITY, setQuality } from '../look.js';

const el = (tag, attrs = {}, text) => Object.assign(document.createElement(tag), attrs, text === undefined ? {} : { textContent: text });

function slider(name, key, tip) {
  const row = el('label', { className: 'slide-row' });
  const input = el('input', { type: 'range', className: 'slide', min: 0, max: 1, step: 0.05, title: tip });
  input.value = audio.volume(key);
  input.dataset.k = key;
  const fill = () => input.style.setProperty('--v', `${Math.round(input.value * 100)}%`);
  input.oninput = () => { audio.setVolume(key, +input.value); fill(); };
  // Keys typed over a slider stay out of the game's camera and hotkeys.
  input.addEventListener('keydown', e => { if (e.key.startsWith('Arrow')) e.stopPropagation(); });
  fill();
  row.append(el('span', { className: 'sub' }, name), input);
  return row;
}

export function soundAndPicture() {
  const box = el('div', { className: 'gm-settings' });
  const picture = el('div', { className: 'slide-row' });
  const choices = el('span', { id: 'picture', className: 'gm-choices' });
  const draw = () => choices.replaceChildren(...Object.entries(QUALITY).map(([k, v]) => {
    const b = el('button', { type: 'button', className: `btn sm${look.quality === k ? ' on' : ''}`, title: 'Lower it if the game stutters' }, v.name);
    b.onclick = () => { setQuality(k); draw(); };
    return b;
  }));
  draw();
  picture.append(el('span', { className: 'sub' }, 'Picture'), choices);
  box.append(slider('Sound', 'sfx', 'The battle, the village and the clicks'), slider('Music', 'music', 'The music'), picture);
  return box;
}
