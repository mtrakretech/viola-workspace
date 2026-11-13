export const notificationSounds = {
  chime: 'Chime',
  bell: 'Soft Bell',
  ping: 'Bright Ping',
  silent: 'Silent',
} as const;

export type NotificationSound = keyof typeof notificationSounds;

const melodies = {
  chime: [[523.25, 0, .22], [659.25, .10, .25], [783.99, .21, .30]],
  bell: [[659.25, 0, .44], [1318.5, 0, .18]],
  ping: [[1046.5, 0, .13], [1396.91, .08, .22]],
} satisfies Record<Exclude<NotificationSound, 'silent'>, number[][]>;

let context: AudioContext | undefined;

export async function unlockNotificationAudio() {
  const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Audio) throw new Error('This browser does not support sound previews.');
  context ??= new Audio();
  if (context.state !== 'running') await context.resume();
}

export function playNotificationSound(sound: NotificationSound) {
  if (!context || context.state !== 'running' || sound === 'silent' || !Object.hasOwn(melodies, sound)) return false;
  const start = context.currentTime + .01;
  for (const [frequency, delay, duration] of melodies[sound]) {
    const tone = context.createOscillator();
    const volume = context.createGain();
    const at = start + delay;
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(.0001, at);
    volume.gain.exponentialRampToValueAtTime(.09, at + .02);
    volume.gain.exponentialRampToValueAtTime(.0001, at + duration);
    tone.connect(volume).connect(context.destination);
    tone.start(at);
    tone.stop(at + duration);
  }
  return true;
}
