type Options = { photos: boolean; videos: boolean; limit: number; maxVideoMB: number };
type Picked = { files: File[]; problem?: string };

/** The iPhone app's own photo library, opened without the "Take Photo / Choose Files" menu.
 *  Undefined in browsers, on Android and in older app versions: use a file input there. */
export const nativePicker = () => (window as Window & { violaPickMedia?: (options: Options) => Promise<Picked> }).violaPickMedia;
