/**
 * The camera behind the story screen. The picture on screen is the camera itself; a recording is drawn on a hidden
 * canvas with one microphone track, so the camera can change in the middle without cutting the video.
 */
export type Facing = 'user' | 'environment';
type ZoomRange = { min: number; max: number };

const TYPES = ['video/mp4;codecs=avc1.42E028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4'];
// Other recordings carry no length, so the server could not check them.
export const RECORD_TYPE = typeof MediaRecorder === 'undefined' ? undefined : TYPES.find(type => MediaRecorder.isTypeSupported(type));
export const CAN_MIX = typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
const WIDTH = 720; const HEIGHT = 1280; const FRAME = 1000 / 30;

export class CameraFeed {
  facing: Facing = 'user';
  zoom = 1;
  private picture?: MediaStreamTrack;
  private sound?: MediaStreamTrack;
  private range?: ZoomRange;
  private zooming = false;
  private closed = false;
  private asked = 0;
  private recorder?: MediaRecorder;
  private frame = 0;

  constructor(private view: HTMLVideoElement, private wantsSound: boolean) {}

  /** Phones cannot run both cameras, so the old one stops before the next one starts. */
  async open(facing: Facing) {
    const turn = ++this.asked;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('No camera');
    this.picture?.stop();
    const video = { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } };
    const needsSound = this.wantsSound && this.sound?.readyState !== 'live';
    let stream: MediaStream | undefined;
    if (needsSound) stream = await navigator.mediaDevices.getUserMedia({ video, audio: true }).catch(() => undefined); // Without the microphone, then.
    stream ??= await navigator.mediaDevices.getUserMedia({ video });
    if (this.closed || turn !== this.asked) { stream.getTracks().forEach(track => track.stop()); return false; }
    this.picture = stream.getVideoTracks()[0];
    this.sound = stream.getAudioTracks()[0] ?? this.sound;
    this.facing = facing; this.zoom = 1;
    const range = (this.picture.getCapabilities?.() as { zoom?: ZoomRange } | undefined)?.zoom;
    this.range = range && range.max > 1 ? range : undefined;
    this.view.srcObject = new MediaStream([this.picture]);
    await this.view.play().catch(() => {});
    if (!this.view.videoWidth) await new Promise<void>(resolve => { this.view.addEventListener('loadeddata', () => resolve(), { once: true }); setTimeout(resolve, 3000); });
    return !this.closed && turn === this.asked;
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
    await track.applyConstraints({ advanced: [{ zoom: wanted } as MediaTrackConstraintSet] }).catch(() => { if (track === this.picture) this.range = undefined; });
    this.zooming = false;
    // The finger may have moved on while the phone was working.
    if (this.range === range && Math.min(range.max, Math.max(range.min, this.zoom)) !== wanted) void this.applyZoom();
  }
  async torch(on: boolean) { await this.picture?.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] }).catch(() => {}); }

  /** Exactly what the 9:16 frame shows, mirrored for the front camera like the preview. */
  draw(canvas: HTMLCanvasElement) {
    const { videoWidth, videoHeight } = this.view;
    if (!videoWidth) return false;
    const width = Math.min(videoWidth, videoHeight * 9 / 16) / this.crop; const height = width * 16 / 9;
    const context = canvas.getContext('2d', { alpha: false })!;
    const mirror = this.facing === 'user';
    context.setTransform(mirror ? -1 : 1, 0, 0, 1, mirror ? canvas.width : 0, 0);
    context.drawImage(this.view, (videoWidth - width) / 2, (videoHeight - height) / 2, width, height, 0, 0, canvas.width, canvas.height);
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
    const recorder = new MediaRecorder(stream, { mimeType: RECORD_TYPE, videoBitsPerSecond: 5_000_000 });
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
  stop() { if (this.recorder?.state === 'recording') this.recorder.stop(); }

  close() {
    this.closed = true; this.stop(); cancelAnimationFrame(this.frame);
    this.picture?.stop(); this.sound?.stop(); this.view.srcObject = null;
  }
}
