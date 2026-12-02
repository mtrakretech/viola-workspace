export function hasNoteContent(note: { title: string; body: string; sketch?: string; attachments?: unknown[] }): boolean {
  const text = note.body.startsWith('<!--viola-rich-->')
    ? note.body.replace(/<!--[\s\S]*?-->|<[^>]*>/g, '').replace(/&nbsp;|&#160;/g, ' ')
    : note.body;
  return Boolean(note.title.trim() || text.trim() || note.sketch || note.attachments?.length);
}
