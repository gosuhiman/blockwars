// Dzwieki. Wszystkie sa robione w kodzie, nie ma plikow z dzwiekami.
let audio = null; // wlacza sie przy pierwszym dzwieku

// Zwraca "glosnik" przegladarki albo null, jesli go nie ma
function getAudio() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audio) audio = new AudioContextClass();
  if (audio.state === 'suspended') audio.resume();
  return audio;
}

// Jek potwora: niski, opadajacy dzwiek. Wielki potwor jeczy nizej.
export function playGroan(big) {
  const audio = getAudio();
  if (!audio) return;

  const now = audio.currentTime;
  const start = (big ? 95 : 150) * (0.9 + Math.random() * 0.25);
  const length = big ? 0.7 : 0.45;

  const voice = audio.createOscillator();
  voice.type = 'sawtooth';
  voice.frequency.setValueAtTime(start, now);
  voice.frequency.exponentialRampToValueAtTime(start * 0.5, now + length);

  // Drzenie glosu, zeby brzmialo jak jek
  const wobble = audio.createOscillator();
  wobble.frequency.value = 9;
  const wobbleSize = audio.createGain();
  wobbleSize.gain.value = start * 0.06;
  wobble.connect(wobbleSize);
  wobbleSize.connect(voice.frequency);

  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 700;

  const volume = audio.createGain();
  volume.gain.setValueAtTime(0.0001, now);
  volume.gain.exponentialRampToValueAtTime(0.25, now + 0.04);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + length);

  voice.connect(filter);
  filter.connect(volume);
  volume.connect(audio.destination);
  voice.start(now);
  wobble.start(now);
  voice.stop(now + length + 0.05);
  wobble.stop(now + length + 0.05);
}

// Wybuch bomby albo strzal bossa: krotki, niski huk
export function playBoom() {
  const audio = getAudio();
  if (!audio) return;

  const now = audio.currentTime;
  const voice = audio.createOscillator();
  voice.type = 'square';
  voice.frequency.setValueAtTime(120, now);
  voice.frequency.exponentialRampToValueAtTime(30, now + 0.4);
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 400;
  const volume = audio.createGain();
  volume.gain.setValueAtTime(0.4, now);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
  voice.connect(filter);
  filter.connect(volume);
  volume.connect(audio.destination);
  voice.start(now);
  voice.stop(now + 0.5);
}
