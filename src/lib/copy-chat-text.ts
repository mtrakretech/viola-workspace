export async function copyChatText(text: string) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch { /* Try the selection-based fallback. */ }
  }
  const previous = document.activeElement as HTMLElement | null;
  const selection = window.getSelection();
  const ranges = Array.from({length:selection?.rangeCount ?? 0}, (_, index) => selection!.getRangeAt(index).cloneRange());
  const input = document.createElement('textarea');
  input.value = text;
  input.readOnly = true;
  input.style.cssText = 'position:fixed;inset:0 auto auto 0;opacity:0;pointer-events:none;font-size:16px';
  document.body.append(input);
  try {
    input.focus({preventScroll:true});
    input.select();
    if (!document.execCommand('copy')) throw new Error('Clipboard unavailable');
  } finally {
    input.remove();
    previous?.focus({preventScroll:true});
    selection?.removeAllRanges();
    for (const range of ranges) selection?.addRange(range);
  }
}
