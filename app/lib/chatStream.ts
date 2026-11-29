import type { ChatExchange, ChatMessage } from './api';

export type ChatStreamEvent =
  | { event: 'user'; data: ChatMessage }
  | { event: 'status' | 'delta'; data: { text: string } }
  | { event: 'done'; data: ChatExchange }
  | { event: 'error'; data: { message: string } };

/** POST SSE with UTF-8 decoding across arbitrary network chunk boundaries. */
export async function streamChat(
  content: string,
  signal: AbortSignal,
  onEvent: (event: ChatStreamEvent) => void,
) {
  const response = await fetch('/api/chat/messages/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({ content }),
    signal,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message ?? '메시지 전송에 실패했어요.');
  }
  if (!response.body) throw new Error('스트리밍을 시작할 수 없어요.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = '',
    eventName = '',
    data: string[] = [],
    completed = false;
  function line(value: string) {
    if (value === '') {
      if (data.length) {
        const parsed = JSON.parse(data.join('\n'));
        if (eventName === 'error') throw new Error(parsed.message);
        if (eventName === 'done') completed = true;
        if (['user', 'status', 'delta', 'done'].includes(eventName))
          onEvent({ event: eventName, data: parsed } as ChatStreamEvent);
      }
      eventName = '';
      data = [];
    } else if (value.startsWith('event:')) eventName = value.slice(6).trim();
    else if (value.startsWith('data:')) data.push(value.slice(5).replace(/^ /, ''));
  }
  try {
    while (true) {
      const chunk = await reader.read();
      pending += chunk.done ? decoder.decode() : decoder.decode(chunk.value, { stream: true });
      let end: number;
      while ((end = pending.indexOf('\n')) >= 0) {
        line(pending.slice(0, end).replace(/\r$/, ''));
        pending = pending.slice(end + 1);
      }
      if (chunk.done) break;
    }
    if (!completed) throw new Error('연결이 끊겨 답변을 끝까지 받지 못했어요. 다시 시도해주세요.');
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
