// Audio module - procedural Web Audio synthesis (optional: gameplay works if blocked)
import { random } from './config/constants.js';

let audio;
const sounds = {};
const activeSounds = new Set();

export function enableAudio() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  try {
    if (!audio) {
      audio = new Context();
      const profiles = {
        0: [.09, 97, 48, .13],
        1: [.22, 68, 25, .19],
        2: [.16, 215, 32, .15],
        3: [.28, 54, 13, .14],
        boom: [.55, 56, 8, .17],
        hurt: [.14, 70, 23, .06],
        pickup: [.19, 620, 14, 0],
      };
      for (const [name, [time, hz, decay, noise]] of Object.entries(profiles)) {
        const b = audio.createBuffer(1, Math.ceil(time * audio.sampleRate), audio.sampleRate);
        const data = b.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          const t = i / audio.sampleRate;
          data[i] = Math.exp(-decay * t) * (.13 * Math.sin(2 * Math.PI * hz * t) + noise * random(-1, 1));
        }
        sounds[name] = b;
      }
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch (error) {
    console.warn('Game audio unavailable:', error);
  }
}

export function sound(name) {
  if (audio?.state !== 'running' || !sounds[name]) return;
  const node = audio.createBufferSource();
  node.buffer = sounds[name];
  node.connect(audio.destination);
  activeSounds.add(node);
  node.onended = () => {
    activeSounds.delete(node);
    node.disconnect();
  };
  node.start();
}

export function stopSounds() {
  for (const node of activeSounds) {
    try {
      node.stop();
    } catch {}
  }
}
