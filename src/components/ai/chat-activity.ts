export type ChatActivity = 'thinking' | 'image' | 'file' | 'memory';

export function chatActivity(event: { type?: string; name?: string; kind?: string }): ChatActivity | null {
  if (event.type === 'status') return event.kind === 'image' ? 'image' : event.kind === 'file' ? 'file' : 'thinking';
  if (event.type !== 'tool_start') return null;
  if (event.name === 'image_generate') return 'image';
  if (event.name === 'artifact_save') return 'file';
  if (event.name?.startsWith('memory_')) return 'memory';
  return 'thinking';
}
