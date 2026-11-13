import path from 'node:path';

const configured = process.env.VIOLA_AI_UPLOAD_DIR;
if (configured && !path.isAbsolute(configured)) throw new Error('VIOLA_AI_UPLOAD_DIR must be an absolute path.');
export const attachmentRoot = path.resolve(configured || path.join(process.cwd(), 'private-uploads'));

export function attachmentPath(relative: string) {
  const destination = path.resolve(attachmentRoot, relative);
  if (!destination.startsWith(attachmentRoot + path.sep)) throw new Error('Invalid attachment path');
  return destination;
}
