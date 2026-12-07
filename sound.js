let audio;
let output;
let noiseBuffer;

export function enableSound() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;
  if (!audio) {
    audio = new AudioContext();
    output = audio.createGain();
    output.gain.value = 0.32;
    output.connect(audio.destination);
    noiseBuffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.6), audio.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  if (audio.state !== "running") audio.resume().catch(() => {});
}

function envelope(source, start, duration, volume) {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(gain);
  gain.connect(output);
}

function tone(start, duration, from, to, volume, type = "sine") {
  const oscillator = audio.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
  envelope(oscillator, start, duration, volume);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

function noise(start, duration, from, to, volume, type = "bandpass") {
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  source.buffer = noiseBuffer;
  filter.type = type;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + duration);
  source.connect(filter);
  envelope(filter, start, duration, volume);
  source.start(start, 0, duration);
}

const cues = {
  tick(time) {
    tone(time, 0.052, 1180, 720, 0.22, "triangle");
    noise(time, 0.022, 3400, 2000, 0.1);
  },
  spawn(time) {
    tone(time, 0.46, 88, 35, 0.56);
    tone(time + 0.018, 0.34, 112, 43, 0.15, "sawtooth");
    noise(time, 0.43, 940, 175, 0.46, "lowpass");
  },
  death(time) {
    tone(time, 0.19, 156, 53, 0.38, "triangle");
    noise(time, 0.068, 3900, 860, 0.76);
    noise(time + 0.045, 0.10, 1450, 390, 0.59);
    noise(time + 0.115, 0.24, 730, 180, 0.54, "lowpass");
  },
  blink(time) {
    tone(time, 0.14, 410, 1350, 0.24, "triangle");
    tone(time + 0.055, 0.17, 1380, 330, 0.15);
    noise(time, 0.16, 3800, 1700, 0.22);
  },
  throw(time) {
    noise(time, 0.18, 1300, 4600, 0.35);
    tone(time, 0.11, 120, 65, 0.2, "triangle");
  },
  catch(time) {
    tone(time, 0.11, 256, 94, 0.31, "triangle");
    noise(time, 0.058, 840, 320, 0.26);
  }
};

export function playSounds(events) {
  if (audio?.state !== "running") return;
  const start = audio.currentTime + 0.01;
  events.forEach((event, index) => {
    if (Object.hasOwn(cues, event)) cues[event](start + index * 0.045);
  });
}
