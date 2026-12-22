import { describe, it, expect } from 'vitest';
import {
  readSSEData,
  anthropicDelta,
  anthropicTruncated,
  anthropicError,
  googleDelta,
  encodeEvent,
} from './stream';

function streamOf(...chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

async function collect(gen: AsyncGenerator<string>): Promise<string[]> {
  const out: string[] = [];
  for await (const item of gen) out.push(item);
  return out;
}

describe('readSSEData', () => {
  it('data: 줄의 내용을 이벤트 단위로 꺼낸다', async () => {
    const body = streamOf('data: {"a":1}\n\ndata: {"a":2}\n\n');
    expect(await collect(readSSEData(body))).toEqual(['{"a":1}', '{"a":2}']);
  });

  it('청크 경계에서 잘린 이벤트도 이어 붙여 읽는다', async () => {
    const body = streamOf('data: {"a"', ':1}\n\ndata: {"a":2}\n', '\n');
    expect(await collect(readSSEData(body))).toEqual(['{"a":1}', '{"a":2}']);
  });

  it('event: 줄과 [DONE] 표식은 무시한다', async () => {
    const body = streamOf('event: ping\ndata: {"a":1}\n\ndata: [DONE]\n\n');
    expect(await collect(readSSEData(body))).toEqual(['{"a":1}']);
  });

  it('한글처럼 멀티바이트 문자가 청크 중간에서 잘려도 깨지지 않는다', async () => {
    const bytes = new TextEncoder().encode('data: {"t":"가나"}\n\n');
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, 11));
        controller.enqueue(bytes.slice(11));
        controller.close();
      },
    });
    expect(await collect(readSSEData(body))).toEqual(['{"t":"가나"}']);
  });
});

describe('anthropicDelta', () => {
  it('text_delta 이벤트에서 텍스트를 꺼낸다', () => {
    const data = JSON.stringify({
      type: 'content_block_delta',
      delta: { type: 'text_delta', text: 'const A' },
    });
    expect(anthropicDelta(data)).toBe('const A');
  });

  it('텍스트가 없는 이벤트는 빈 문자열이다', () => {
    expect(anthropicDelta(JSON.stringify({ type: 'message_start' }))).toBe('');
  });

  it('JSON이 아닌 데이터는 빈 문자열이다', () => {
    expect(anthropicDelta('not json')).toBe('');
  });
});

describe('anthropicTruncated', () => {
  it('message_delta의 stop_reason이 max_tokens이면 잘림이다', () => {
    const data = JSON.stringify({ type: 'message_delta', delta: { stop_reason: 'max_tokens' } });
    expect(anthropicTruncated(data)).toBe(true);
  });

  it('정상 종료(end_turn)나 다른 이벤트는 잘림이 아니다', () => {
    const end = JSON.stringify({ type: 'message_delta', delta: { stop_reason: 'end_turn' } });
    expect(anthropicTruncated(end)).toBe(false);
    expect(anthropicTruncated(JSON.stringify({ type: 'message_start' }))).toBe(false);
    expect(anthropicTruncated('not json')).toBe(false);
  });
});

describe('anthropicError', () => {
  it('스트림 중간의 error 이벤트에서 오류 메시지를 꺼낸다', () => {
    const data = JSON.stringify({
      type: 'error',
      error: { type: 'overloaded_error', message: 'Overloaded' },
    });
    expect(anthropicError(data)).toBe('Overloaded');
  });

  it('error가 아닌 이벤트나 깨진 데이터는 null이다', () => {
    expect(anthropicError(JSON.stringify({ type: 'message_start' }))).toBeNull();
    expect(anthropicError('not json')).toBeNull();
  });

  it('메시지가 없는 error 이벤트도 일반 안내를 돌려준다', () => {
    expect(anthropicError(JSON.stringify({ type: 'error' }))).toBe('Claude 응답 중 오류가 발생했습니다.');
  });
});

describe('googleDelta', () => {
  it('candidates의 parts 텍스트를 이어 붙인다', () => {
    const data = JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'const ' }, { text: 'B' }] } }],
    });
    expect(googleDelta(data)).toEqual({ text: 'const B', truncated: false });
  });

  it('finishReason이 MAX_TOKENS이면 잘림으로 표시한다', () => {
    const data = JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'x' }] }, finishReason: 'MAX_TOKENS' }],
    });
    expect(googleDelta(data).truncated).toBe(true);
  });

  it('JSON이 아니거나 candidates가 없으면 빈 결과다', () => {
    expect(googleDelta('oops')).toEqual({ text: '', truncated: false });
    expect(googleDelta('{}')).toEqual({ text: '', truncated: false });
  });
});

describe('encodeEvent', () => {
  it('이벤트를 줄바꿈으로 끝나는 JSON 한 줄로 만든다', () => {
    expect(encodeEvent({ type: 'delta', text: '가' })).toBe('{"type":"delta","text":"가"}\n');
  });
});
