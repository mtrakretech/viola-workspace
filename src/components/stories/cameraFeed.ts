/**
 * The camera behind the story screen. Every picture is drawn on the screen canvas: phones that show the
 * camera directly turn or shrink it for a moment after each start. A recording is drawn on a hidden canvas with one
 * microphone track, so the camera can change in the middle without cutting the video.
 */
import type { Filter } from './filters';
export type Facing = 'user' | 'environment';
type ZoomRange = { min: number; max: number };

const TYPES = ['video/mp4;codecs=avc1.42E028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4'];
// Other recordings carry no length, so the server could not check them.
export const RECORD_TYPE = typeof MediaRecorder === 'undefined' ? undefined : TYPES.find(type => MediaRecorder.isTypeSupported(type));
export const CAN_MIX = typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
/** Does the browser announce each new picture? */
const TELLS = typeof HTMLVideoElement !== 'undefined' && 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
/** Browsers record like a phone call unless told otherwise: echo removal makes voices thin and hollow. Noise is still taken out. */
const MICROPHONE: MediaTrackConstraints = { echoCancellation: false, noiseSuppression: true, autoGainControl: true, sampleRate: { ideal: 48_000 } };
const WIDTH = 720; const HEIGHT = 1280; const FRAME = 1000 / 30;

export class CameraFeed {
  facing: Facing = 'user';
  zoom = 1;
  filter?: Filter;
  private light = false;
  private picture?: MediaStreamTrack;
  private sound?: MediaStreamTrack;
  private range?: ZoomRange;
  private zooming = false;
  private closed = false;
  private asked = 0;
  private recorder?: MediaRecorder;
  private frame = 0;
  private loop = 0;
  private waiting = 0;
  private fresh = false;
  private painted = 0;
  private turning = true;
  private held = false;
  /** Called when the phone takes the camera away (a call, another app). */
  onLost?: () => void;

  constructor(private view: HTMLVideoElement, private wantsSound: boolean, private screen: HTMLCanvasElement) { this.loop = requestAnimationFrame(this.paint); }

  private listen() {
    if (!TELLS) return;
    this.view.cancelVideoFrameCallback(this.waiting);
    this.waiting = this.view.requestVideoFrameCallback(() => { this.fresh = true; if (!this.closed) this.listen(); });
  }
  private paint = (now: number) => {
    this.loop = requestAnimationFrame(this.paint);
    if (this.turning || this.held || document.hidden || this.view.readyState < 2) return;
    // Only new pictures are drawn; a phone that does not announce them gets about 30 a second.
    const since = now - this.painted;
    if (TELLS ? !this.fresh && since < 200 : since < FRAME - 4) return;
    this.fresh = false; this.painted = now;
    this.draw(this.screen);
  };
  /** The canvas gets the shape of its place, sharp enough for the screen and never larger than a story. */
  shape(width: number, height: number) {
    if (width < 1 || height < 1) return;
    const wide = Math.min(1080, Math.round(width * Math.min(window.devicePixelRatio || 1, 2.5))); const high = Math.round(wide * height / width);
    if (this.screen.width === wide && this.screen.height === high) return;
    this.screen.width = wide; this.screen.height = high;
    if (!this.turning && !this.held) this.draw(this.screen);
  }
  /** The last picture stays, while a photo is being saved for example. */
  hold(on: boolean) { this.held = on; }
  get hasSound() { return this.sound?.readyState === 'live' && !this.sound.muted; }
  get live() { return this.picture?.readyState === 'live'; }
  wake() { void this.view.play().catch(() => {}); this.listen(); }

  /** Phones cannot run both cameras, so the old one stops before the next one starts. */
  async open(facing: Facing) {
    const turn = ++this.asked; this.turning = true;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('No camera');
    this.picture?.stop();
    const video = { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } };
    const needsSound = this.wantsSound && this.sound?.readyState !== 'live';
    let stream: MediaStream | undefined;
    if (needsSound) stream = await navigator.mediaDevices.getUserMedia({ video, audio: MICROPHONE }).catch(() => undefined); // Without the microphone, then.
    stream ??= await navigator.mediaDevices.getUserMedia({ video });
    if (this.closed || turn !== this.asked) { stream.getTracks().forEach(track => track.stop()); return false; }
    this.picture = stream.getVideoTracks()[0];
    this.sound = stream.getAudioTracks()[0] ?? this.sound;
    const track = this.picture; track.addEventListener('ended', () => { if (track === this.picture && !this.closed) this.onLost?.(); });
    this.facing = facing; this.zoom = 1; this.light = false;
    const range = (this.picture.getCapabilities?.() as { zoom?: ZoomRange } | undefined)?.zoom;
    this.range = range && range.max > 1 ? range : undefined;
    this.view.srcObject = new MediaStream([this.picture]);
    await this.view.play().catch(() => {});
    // The first real picture of this camera: until then the old size is still reported, and the picture would sit wrong.
    await new Promise<void>(resolve => { const timer = setTimeout(resolve, 3000); const done = () => { clearTimeout(timer); resolve(); };
      if (this.view.requestVideoFrameCallback) this.view.requestVideoFrameCallback(done); else if (this.view.readyState > 1) done(); else this.view.addEventListener('loadeddata', done, { once: true }); });
    // A phone held upright may still name the size of the lying picture for a moment.
    const upright = window.matchMedia('(pointer: coarse) and (orientation: portrait)').matches;
    for (const end = performance.now() + 400; upright && this.view.videoWidth > this.view.videoHeight && performance.now() < end && !this.closed;) await new Promise(resolve => setTimeout(resolve, 30));
    if (this.closed || turn !== this.asked) return false;
    this.turning = false; this.painted = 0; this.listen(); this.draw(this.screen);
    return true;
  }

  get maxZoom() { return Math.min(8, Math.max(this.range?.max ?? 1, 4)); }
  /** What the phone cannot do itself is done by cropping. */
  get crop() { return this.range ? Math.max(1, this.zoom / this.range.max) : this.zoom; }
  setZoom(value: number) {
    this.zoom = Math.min(this.maxZoom, Math.max(1, value));
    if (this.range && !this.zooming) void this.applyZoom();
    return this.zoom;
  }
  private async applyZoom() {
    const track = this.picture; const range = this.range;
    if (!track || !range) return;
    const wanted = Math.min(range.max, Math.max(range.min, this.zoom));
    this.zooming = true;
    await track.applyConstraints({ advanced: [({ zoom: wanted, ...(this.light ? { torch: true } : {}) }) as MediaTrackConstraintSet] }).catch(() => { if (track === this.picture) this.range = undefined; });
    this.zooming = false;
    // The finger may have moved on while the phone was working.
    if (this.range === range && Math.min(range.max, Math.max(range.min, this.zoom)) !== wanted) void this.applyZoom();
  }
  get hasTorch() { return Boolean((this.picture?.getCapabilities?.() as { torch?: boolean } | undefined)?.torch); }
  /** New settings replace the old ones, so light and zoom are always sent together. */
  async torch(on: boolean) {
    if (!this.picture || on === this.light) return;
    this.light = on;
    const zoom = this.range ? { zoom: Math.min(this.range.max, Math.max(this.range.min, this.zoom)) } : {};
    await this.picture.applyConstraints({ advanced: [{ ...zoom, torch: on } as object as MediaTrackConstraintSet] }).catch(() => { this.light = false; });
  }
  /** For automatic flash: is the picture dark? */
  isDark() {
    if (!this.view.videoWidth) return false;
    const tiny = document.createElement('canvas'); tiny.width = tiny.height = 16;
    const context = tiny.getContext('2d', { willReadFrequently: true })!; context.drawImage(this.view, 0, 0, 16, 16);
    const { data } = context.getImageData(0, 0, 16, 16); let light = 0;
    for (let at = 0; at < data.length; at += 4) light += data[at] * .299 + data[at + 1] * .587 + data[at + 2] * .114;
    return light / 256 < 75;
  }

  /** Exactly what is on screen for a canvas of this shape, mirrored for the front camera like the preview. */
  draw(canvas: HTMLCanvasElement) {
    const { videoWidth, videoHeight } = this.view;
    if (!videoWidth) return false;
    const width = Math.min(videoWidth, videoHeight * canvas.width / canvas.height) / this.crop; const height = width * canvas.height / canvas.width;
    const context = canvas.getContext('2d', { alpha: false })!;
    const mirror = this.facing === 'user';
    context.setTransform(mirror ? -1 : 1, 0, 0, 1, mirror ? canvas.width : 0, 0);
    context.drawImage(this.view, (videoWidth - width) / 2, (videoHeight - height) / 2, width, height, 0, 0, canvas.width, canvas.height);
    for (const [blend, color] of this.filter?.layers ?? []) { context.globalCompositeOperation = blend; context.fillStyle = color; context.fillRect(0, 0, canvas.width, canvas.height); }
    context.globalCompositeOperation = 'source-over';
    return true;
  }

  record(done: (video: Blob | null) => void, switching: () => boolean) {
    if (!RECORD_TYPE || !this.picture || this.recorder) return false;
    let stream: MediaStream;
    if (CAN_MIX) {
      const canvas = document.createElement('canvas'); canvas.width = WIDTH; canvas.height = HEIGHT;
      this.draw(canvas);
      let last = 0;
      const loop = (now: number) => {
        this.frame = requestAnimationFrame(loop);
        if (now - last < FRAME - 4) return;
        last = now;
        // While the other camera starts, the last picture stays: drawing it again keeps the video running.
        if (switching() || this.view.readyState < 2 || !this.draw(canvas)) canvas.getContext('2d')!.drawImage(canvas, 0, 0, 1, 1, 0, 0, 1, 1);
      };
      this.frame = requestAnimationFrame(loop);
      stream = canvas.captureStream(30);
    } else stream = new MediaStream([this.picture]);
    if (this.sound?.readyState === 'live') stream.addTrack(this.sound);
    const parts: Blob[] = []; const began = Date.now();
    const recorder = new MediaRecorder(stream, { mimeType: RECORD_TYPE, videoBitsPerSecond: 5_000_000, audioBitsPerSecond: 192_000 });
    recorder.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
    recorder.onstop = () => {
      cancelAnimationFrame(this.frame); this.recorder = undefined;
      if (CAN_MIX) stream.getVideoTracks()[0]?.stop();
      if (!this.closed) done(Date.now() - began > 600 && parts.length ? new Blob(parts, { type: 'video/mp4' }) : null);
    };
    recorder.start();
    this.recorder = recorder;
    return true;
  }
  /** Boomerang: a second and a half, then played forward and backward three times on the screen canvas while it is recorded. */
  async boomerang(screen: HTMLCanvasElement, taken: () => void): Promise<Blob | null> {
    if (!RECORD_TYPE || !CAN_MIX || this.recorder) return null;
    const frames: HTMLCanvasElement[] = [];
    const tick = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
    let last = 0; const end = performance.now() + 1500;
    for (let now = await tick(); now < end && !this.closed; now = await tick()) {
      if (now - last < 1000 / 15 - 4) continue;
      last = now;
      const frame = document.createElement('canvas'); frame.width = 540; frame.height = 960;
      if (this.draw(frame)) frames.push(frame);
    }
    if (this.closed || frames.length < 5) return null;
    taken();
    screen.width = WIDTH; screen.height = HEIGHT;
    const context = screen.getContext('2d', { alpha: false })!;
    const order = [...frames, ...frames.slice(1, -1).reverse()]; const all = [...order, ...order, ...order, frames[0]];
    context.drawImage(frames[0], 0, 0, WIDTH, HEIGHT);
    const stream = screen.captureStream(30); const parts: Blob[] = [];
    const recorder = new MediaRecorder(stream, { mimeType: RECORD_TYPE, videoBitsPerSecond: 5_000_000 }); this.recorder = recorder;
    recorder.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
    const saved = new Promise<void>(resolve => { recorder.onstop = () => resolve(); });
    recorder.start(); const began = performance.now(); let shown = 0;
    for (let now = await tick(); shown < all.length - 1 && !this.closed && recorder.state === 'recording'; now = await tick()) {
      const at = Math.min(all.length - 1, Math.floor((now - began) / (1000 / 28)));
      if (at !== shown) { shown = at; context.drawImage(all[at], 0, 0, WIDTH, HEIGHT); }
    }
    if (recorder.state !== 'inactive') recorder.stop();
    await saved; this.recorder = undefined; stream.getTracks().forEach(track => track.stop());
    return this.closed || !parts.length ? null : new Blob(parts, { type: 'video/mp4' });
  }
  stop() { if (this.recorder?.state === 'recording') this.recorder.stop(); }

  close() {
    this.closed = true; this.stop(); cancelAnimationFrame(this.frame); cancelAnimationFrame(this.loop); this.view.cancelVideoFrameCallback?.(this.waiting);
    this.picture?.stop(); this.sound?.stop(); this.view.srcObject = null;
  }
}
