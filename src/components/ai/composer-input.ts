export function shouldSendOnEnter(event: { key: string; shiftKey: boolean; repeat: boolean; nativeEvent: { isComposing: boolean; keyCode: number } }) {
  return event.key === 'Enter' && !event.shiftKey && !event.repeat && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229;
}
