/** NDJSON(줄마다 JSON) 스트림을 읽어 파싱된 객체를 순서대로 내보낸다. 빈 줄과 깨진 줄은 건너뛴다. */
export async function* readNdjson<T>(body: ReadableStream<Uint8Array>): AsyncGenerator<T> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const parse = (line: string): T[] => {
    if (!line.trim()) return [];
    try {
      return [JSON.parse(line) as T];
    } catch {
      return [];
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    // stream: true 여야 청크 경계에 걸친 멀티바이트 문자가 깨지지 않는다.
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) yield* parse(line);
  }

  buffer += decoder.decode();
  yield* parse(buffer);
}
