import { workspaceRequest } from '../../lib/workspace-request';
import { uuid } from './stories';

const PART = 6 * 1024 * 1024;

/** Sends a file in parts and answers with the name under which the server keeps it for now. */
export async function sendFile(file: Blob, kind: string, sent: (bytes: number) => void) {
  const upload = uuid();
  for (let offset = 0; offset < file.size; offset += PART) {
    const form = new FormData();
    const part = file.slice(offset, offset + PART);
    form.set('upload', upload); form.set('kind', kind); form.set('offset', String(offset)); form.set('size', String(file.size)); form.set('file', part, 'part');
    // A part can be sent again safely, so one lost connection does not lose the whole upload.
    for (let attempt = 0; ; attempt++) {
      try { await workspaceRequest('stories/upload', form); break; } catch (error) {
        const status = (error as { status?: number }).status;
        if (attempt >= 3 || (status && status < 500)) throw error;
        await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
      }
    }
    sent(part.size);
  }
  return upload;
}
