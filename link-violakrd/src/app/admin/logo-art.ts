import { bioPath } from "@/lib/base-path";
import { logoFile, plain, type Client } from "./workspace-clients";

/** Where the picture goes: the browser tab, the photo circle, or a link button. */
export type LogoUse = "tab" | "photo" | "icon";
export const ink = "#17131b";

const light = (hex: string) => {
  const n = parseInt(hex.slice(1, 7), 16);
  return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
};

/** The picture without the empty space around it, and how light its colours are. */
export async function readPicture(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "Could not load this logo.");
  const object = URL.createObjectURL(await response.blob());
  // An <img>, not createImageBitmap: that one cannot read SVG files.
  const image = new Image();
  try { image.src = object; await image.decode(); } catch { throw new Error("Could not read this logo."); } finally { URL.revokeObjectURL(object); }
  const own = { width: image.naturalWidth || 512, height: image.naturalHeight || 512 };
  const scale = Math.min(1, 1024 / Math.max(own.width, own.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(own.width * scale));
  canvas.height = Math.max(1, Math.round(own.height * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  let left = width, top = height, right = -1, bottom = -1, sum = 0, weight = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4, alpha = data[i + 3];
    if (alpha < 12) continue;
    if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y;
    sum += (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255 * alpha; weight += alpha;
  }
  if (right < 0) throw new Error("This logo is empty.");
  const cut = document.createElement("canvas");
  cut.width = right - left + 1; cut.height = bottom - top + 1;
  cut.getContext("2d")!.drawImage(canvas, left, top, cut.width, cut.height, 0, 0, cut.width, cut.height);
  // A logo that fills its whole box is a picture: recolouring it would leave a plain block.
  return { image: cut, light: sum / weight, solid: weight / 255 > cut.width * cut.height * .97 };
}
export type Logo = Awaited<ReturnType<typeof readPicture>>;

/** Colours to start with, so the logo can be seen: many are white on nothing. */
export function startLook(logo: Logo, use: LogoUse, surface: string, text: string) {
  if (use === "tab") return { colour: "", background: logo.solid ? "" : logo.light > .72 ? ink : "#ffffff" };
  return { colour: !logo.solid && Math.abs(logo.light - light(surface)) < .3 ? text : "", background: "" };
}

/** A square picture: the logo in the middle, recoloured and on a background when asked. */
export function drawLogo(logo: Logo, use: LogoUse, colour: string, background: string) {
  const size = use === "tab" ? 256 : 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  const room = size * (background ? (use === "photo" ? .64 : .76) : .98);
  const scale = Math.min(room / logo.image.width, room / logo.image.height);
  const width = logo.image.width * scale, height = logo.image.height * scale;
  context.drawImage(logo.image, (size - width) / 2, (size - height) / 2, width, height);
  if (colour) { context.globalCompositeOperation = "source-in"; context.fillStyle = colour; context.fillRect(0, 0, size, size); }
  if (background) {
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = background;
    context.beginPath();
    // The photo is cut to its own shape by the page; the others get round corners here.
    if (use === "photo") context.rect(0, 0, size, size); else context.roundRect(0, 0, size, size, size * .22);
    context.fill();
  }
  return canvas;
}

/** The drawing as a file. A photo with a background fills its circle, which is how the page treats a JPG. */
export async function logoToFile(canvas: HTMLCanvasElement, name: string, jpg = false) {
  const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, jpg ? "image/jpeg" : "image/png", .94));
  if (!blob) throw new Error("Could not prepare this logo.");
  return new File([blob], `${plain(name) || "client"}-logo.${jpg ? "jpg" : "png"}`, { type: blob.type });
}

/** Would this see-through logo disappear on the page's card? */
export const hardToSee = (logo: Logo, surface: string) => !logo.solid && Math.abs(logo.light - light(surface)) < .2;

export async function send(file: File): Promise<string> {
  const form = new FormData(); form.set("file", file);
  const response = await fetch(bioPath("/api/admin/assets"), { method: "POST", body: form });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Upload failed.");
  return result.src;
}

/** Photo and tab icon for a new page, uploaded and ready to use. */
export async function clientPictures(client: Client, surface: string, text: string) {
  const logo = await readPicture(logoFile(client.id));
  const make = (use: LogoUse) => { const look = startLook(logo, use, surface, text); return logoToFile(drawLogo(logo, use, look.colour, look.background), client.name); };
  const [avatar, favicon] = await Promise.all([make("photo").then(send), make("tab").then(send)]);
  return { avatar, favicon };
}
