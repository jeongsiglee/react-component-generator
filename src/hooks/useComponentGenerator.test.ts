import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useComponentGenerator } from './useComponentGenerator';

const STORAGE_KEY = 'rcg:components';

const saved = [
  { id: '1', prompt: '카드', code: 'render(<div/>)', createdAt: '2026-12-22T01:00:00.000Z' },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

// 이벤트를 원하는 시점에 흘려보낼 수 있는 NDJSON 응답 본문.
function controlledStream() {
  const encoder = new TextEncoder();
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
  });
  return {
    body,
    push: (event: object) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`)),
    close: () => controller.close(),
  };
}

describe('useComponentGenerator 스트리밍', () => {
  it('delta가 도착하면 생성 중 컴포넌트의 코드가 점점 채워진다', async () => {
    const stream = controlledStream();
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, body: stream.body });
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useComponentGenerator());

    act(() => {
      void result.current.generate('카드', undefined, 'google');
    });
    stream.push({ type: 'delta', text: 'const A' });
    await waitFor(() => expect(result.current.components[0]?.code).toBe('const A'));
    expect(result.current.components[0].status).toBe('streaming');

    stream.push({ type: 'delta', text: ' = 1;' });
    await waitFor(() => expect(result.current.components[0].code).toBe('const A = 1;'));

    stream.push({ type: 'done', code: 'const A = 1;\nrender(<A />);' });
    stream.close();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });

  it('done이 도착하면 최종 코드로 교체하고 완료 상태로 바꾼다', async () => {
    const stream = controlledStream();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, body: stream.body }));
    const { result } = renderHook(() => useComponentGenerator());

    stream.push({ type: 'delta', text: 'partial' });
    stream.push({ type: 'done', code: 'final code' });
    stream.close();
    await act(() => result.current.generate('카드', undefined, 'google'));

    expect(result.current.components).toHaveLength(1);
    expect(result.current.components[0].code).toBe('final code');
    expect(result.current.components[0].status).toBe('done');
  });

  it('delta 없이 done만 와도 컴포넌트를 추가한다', async () => {
    const stream = controlledStream();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, body: stream.body }));
    const { result } = renderHook(() => useComponentGenerator());

    stream.push({ type: 'done', code: 'only final' });
    stream.close();
    await act(() => result.current.generate('카드', undefined, 'google'));

    expect(result.current.components).toHaveLength(1);
    expect(result.current.components[0].status).toBe('done');
  });

  it('스트림 중간에 error 이벤트가 오면 미완성 컴포넌트를 지우고 오류를 보여준다', async () => {
    const stream = controlledStream();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, body: stream.body }));
    const { result } = renderHook(() => useComponentGenerator());

    stream.push({ type: 'delta', text: 'partial' });
    stream.push({ type: 'error', error: '모델 과부하' });
    stream.close();
    await act(() => result.current.generate('카드', undefined, 'google'));

    expect(result.current.components).toEqual([]);
    expect(result.current.error).toBe('모델 과부하');
  });

  it('done 없이 스트림이 끊기면 오류로 처리하고 미완성 컴포넌트를 지운다', async () => {
    const stream = controlledStream();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, body: stream.body }));
    const { result } = renderHook(() => useComponentGenerator());

    stream.push({ type: 'delta', text: 'partial' });
    stream.close();
    await act(() => result.current.generate('카드', undefined, 'google'));

    expect(result.current.components).toEqual([]);
    expect(result.current.error).toMatch(/중간에 끊/);
  });

  it('HTTP 오류 응답이면 서버가 준 오류 메시지를 보여준다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: 'API 키 필요' }) }),
    );
    const { result } = renderHook(() => useComponentGenerator());
    await act(() => result.current.generate('카드', undefined, 'google'));
    expect(result.current.error).toBe('API 키 필요');
    expect(result.current.components).toEqual([]);
  });

  it('요청이 겹쳐도 마지막 요청이 끝날 때까지 isLoading을 유지한다', async () => {
    const first = controlledStream();
    const second = controlledStream();
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({ ok: true, body: first.body })
        .mockResolvedValueOnce({ ok: true, body: second.body }),
    );
    const { result } = renderHook(() => useComponentGenerator());

    act(() => {
      void result.current.generate('하나', undefined, 'google');
      void result.current.generate('둘', undefined, 'google');
    });
    first.push({ type: 'done', code: 'one' });
    first.close();
    await waitFor(() => expect(result.current.components.some((c) => c.code === 'one')).toBe(true));
    expect(result.current.isLoading).toBe(true);

    second.push({ type: 'done', code: 'two' });
    second.close();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });

  it('생성 중 delta가 계속 와도 localStorage 쓰기를 반복하지 않는다', async () => {
    const stream = controlledStream();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, body: stream.body }));
    const { result } = renderHook(() => useComponentGenerator());
    const setItem = vi.spyOn(Storage.prototype, 'setItem');

    act(() => {
      void result.current.generate('카드', undefined, 'google');
    });
    stream.push({ type: 'delta', text: 'a' });
    await waitFor(() => expect(result.current.components[0]?.code).toBe('a'));
    const before = setItem.mock.calls.length;

    stream.push({ type: 'delta', text: 'b' });
    stream.push({ type: 'delta', text: 'c' });
    await waitFor(() => expect(result.current.components[0].code).toBe('abc'));
    expect(setItem.mock.calls.length).toBe(before);

    stream.push({ type: 'done', code: 'final' });
    stream.close();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    // 완료되면 저장 대상이 바뀌므로 한 번 저장한다.
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toHaveLength(1);
    setItem.mockRestore();
  });

  it('생성 중인 컴포넌트는 localStorage에 저장하지 않는다', async () => {
    const stream = controlledStream();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, body: stream.body }));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => {
      void result.current.generate('카드', undefined, 'google');
    });
    stream.push({ type: 'delta', text: 'partial' });
    await waitFor(() => expect(result.current.components).toHaveLength(1));
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')).toEqual([]);

    stream.push({ type: 'done', code: 'final' });
    stream.close();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });
});

describe('useComponentGenerator 영속화', () => {
  it('저장된 컴포넌트 목록을 복원하고 createdAt을 Date로 되살린다', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    const { result } = renderHook(() => useComponentGenerator());
    expect(result.current.components).toHaveLength(1);
    expect(result.current.components[0].createdAt).toBeInstanceOf(Date);
    expect(result.current.components[0].prompt).toBe('카드');
  });

  it('생성에 성공하면 새 컴포넌트를 localStorage에 저장한다', async () => {
    const stream = controlledStream();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, body: stream.body }));
    stream.push({ type: 'done', code: 'render(<p/>)' });
    stream.close();
    const { result } = renderHook(() => useComponentGenerator());
    await act(() => result.current.generate('문단', undefined, 'google'));
    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      expect(stored).toHaveLength(1);
      expect(stored[0].code).toBe('render(<p/>)');
    });
  });

  it('삭제와 전체 삭제도 저장소에 반영한다', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    const { result } = renderHook(() => useComponentGenerator());
    act(() => result.current.removeComponent('1'));
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual([]);
  });

  it('저장된 데이터가 배열이 아니면 빈 목록으로 시작한다', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ broken: true }));
    const { result } = renderHook(() => useComponentGenerator());
    expect(result.current.components).toEqual([]);
  });
});
