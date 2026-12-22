import { describe, it, expect } from 'vitest';
import { readNdjson } from './ndjson';

function streamOf(...chunks: Array<string | Uint8Array>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk);
      }
      controller.close();
    },
  });
}

async function collect<T>(gen: AsyncGenerator<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of gen) out.push(item);
  return out;
}

describe('readNdjson', () => {
  it('줄마다 JSON을 파싱해 순서대로 내보낸다', async () => {
    const body = streamOf('{"a":1}\n{"a":2}\n');
    expect(await collect(readNdjson(body))).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it('청크 경계에서 잘린 줄을 이어 붙여 읽는다', async () => {
    const body = streamOf('{"a"', ':1}\n{"a":2}', '\n');
    expect(await collect(readNdjson(body))).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it('마지막 줄에 줄바꿈이 없어도 읽는다', async () => {
    expect(await collect(readNdjson(streamOf('{"a":1}')))).toEqual([{ a: 1 }]);
  });

  it('빈 줄과 깨진 줄은 건너뛴다', async () => {
    const body = streamOf('\n{"a":1}\nnot json\n{"a":2}\n');
    expect(await collect(readNdjson(body))).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it('멀티바이트 문자가 청크 중간에서 잘려도 깨지지 않는다', async () => {
    const bytes = new TextEncoder().encode('{"t":"가나"}\n');
    const body = streamOf(bytes.slice(0, 7), bytes.slice(7));
    expect(await collect(readNdjson(body))).toEqual([{ t: '가나' }]);
  });
});
