export type StreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; code: string }
  | { type: 'error'; error: string };

/** SSE 응답 본문에서 `data:` 줄의 내용만 이벤트 단위로 꺼낸다. */
export async function* readSSEData(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  // stream: true 로 디코딩해야 청크 경계에 걸친 멀티바이트 문자가 깨지지 않는다.
  const decoder = new TextDecoder();
  let buffer = '';

  const drain = function* (flush: boolean): Generator<string> {
    // 빈 줄(\n\n)이 이벤트 경계다.
    const events = buffer.split(/\r?\n\r?\n/);
    buffer = flush ? '' : (events.pop() ?? '');
    for (const event of flush ? events.filter(Boolean) : events) {
      const data = event
        .split(/\r?\n/)
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trimStart())
        .join('\n');
      if (data && data !== '[DONE]') yield data;
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    yield* drain(false);
  }
  buffer += decoder.decode();
  yield* drain(true);
}

export function anthropicDelta(data: string): string {
  try {
    const event = JSON.parse(data) as {
      type?: string;
      delta?: { type?: string; text?: string };
    };
    if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
      return event.delta.text ?? '';
    }
  } catch {
    // 깨진 이벤트는 건너뛴다.
  }
  return '';
}

/** message_delta 이벤트의 stop_reason이 max_tokens이면 응답이 잘린 것이다. */
export function anthropicTruncated(data: string): boolean {
  try {
    const event = JSON.parse(data) as { type?: string; delta?: { stop_reason?: string } };
    return event.type === 'message_delta' && event.delta?.stop_reason === 'max_tokens';
  } catch {
    return false;
  }
}

export function googleDelta(data: string): { text: string; truncated: boolean } {
  try {
    const event = JSON.parse(data) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
        finishReason?: string;
      }>;
    };
    const candidate = event.candidates?.[0];
    return {
      text: candidate?.content?.parts?.map((p) => p.text ?? '').join('') ?? '',
      truncated: candidate?.finishReason === 'MAX_TOKENS',
    };
  } catch {
    return { text: '', truncated: false };
  }
}

export function encodeEvent(event: StreamEvent): string {
  return `${JSON.stringify(event)}\n`;
}
