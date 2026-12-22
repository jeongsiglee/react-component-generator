import { useState, useCallback, useEffect, useRef } from 'react';
import type { ComponentStatus, GeneratedComponent, Provider, StreamEvent } from '../types';
import { readStorage, writeStorage } from '../utils/storage';
import { readNdjson } from '../utils/ndjson';

const STORAGE_KEY = 'rcg:components';

type StoredComponent = Omit<GeneratedComponent, 'createdAt'> & { createdAt: string };

function loadComponents(): GeneratedComponent[] {
  const stored = readStorage<unknown>(STORAGE_KEY, []);
  if (!Array.isArray(stored)) return [];
  return (stored as StoredComponent[]).map((c) => ({ ...c, createdAt: new Date(c.createdAt) }));
}

interface UseComponentGeneratorReturn {
  components: GeneratedComponent[];
  isLoading: boolean;
  error: string | null;
  generate: (prompt: string, apiKey: string | undefined, provider: Provider) => Promise<void>;
  removeComponent: (id: string) => void;
  clearAll: () => void;
}

export function useComponentGenerator(): UseComponentGeneratorReturn {
  const [components, setComponents] = useState<GeneratedComponent[]>(loadComponents);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 요청이 겹쳐도 마지막 요청이 끝날 때까지 로딩 상태를 유지하기 위한 진행 중 요청 수.
  const pending = useRef(0);

  // 마지막으로 저장한 목록. 스트리밍 중 delta마다 같은 내용을 다시 직렬화하지 않기 위해 둔다.
  const lastSaved = useRef<GeneratedComponent[] | null>(null);

  useEffect(() => {
    // 생성 중인 미완성 컴포넌트는 저장하지 않는다.
    const persistable = components.filter((c) => c.status !== 'streaming');
    const prev = lastSaved.current;
    if (prev && prev.length === persistable.length && prev.every((c, i) => c === persistable[i])) {
      return;
    }
    lastSaved.current = persistable;
    writeStorage(STORAGE_KEY, persistable);
  }, [components]);

  const generate = useCallback(async (prompt: string, apiKey: string | undefined, provider: Provider) => {
    pending.current += 1;
    setIsLoading(true);
    setError(null);

    // 첫 델타가 오면 생성 중 컴포넌트를 만들고, 이후 같은 id의 코드를 갱신한다.
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    let started = false;
    let streamed = '';

    const upsert = (code: string, status: ComponentStatus) => {
      if (!started) {
        started = true;
        const created: GeneratedComponent = { id, prompt, code, status, createdAt: new Date() };
        setComponents((prev) => [created, ...prev]);
      } else {
        setComponents((prev) => prev.map((c) => (c.id === id ? { ...c, code, status } : c)));
      }
    };

    try {
      const res = await fetch('/api/generate/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, ...(apiKey && { apiKey }), provider }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to generate component');
      }

      let finished = false;
      for await (const event of readNdjson<StreamEvent>(res.body)) {
        if (event.type === 'delta') {
          streamed += event.text;
          upsert(streamed, 'streaming');
        } else if (event.type === 'done') {
          upsert(event.code, 'done');
          finished = true;
        } else if (event.type === 'error') {
          throw new Error(event.error);
        }
      }

      if (!finished) {
        throw new Error('응답이 중간에 끊겼습니다. 다시 시도해주세요.');
      }
    } catch (err) {
      if (started) {
        setComponents((prev) => prev.filter((c) => c.id !== id));
      }
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
    } finally {
      pending.current -= 1;
      if (pending.current === 0) setIsLoading(false);
    }
  }, []);

  const removeComponent = useCallback((id: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    setComponents([]);
  }, []);

  return { components, isLoading, error, generate, removeComponent, clearAll };
}
