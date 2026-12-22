import { describe, it, expect, vi } from 'vitest';
import { readStorage, writeStorage } from './storage';

describe('storage', () => {
  it('저장한 값을 같은 키로 다시 읽을 수 있다', () => {
    writeStorage('k', { a: 1, list: ['x'] });
    expect(readStorage('k', null)).toEqual({ a: 1, list: ['x'] });
  });

  it('저장된 값이 없으면 fallback을 돌려준다', () => {
    expect(readStorage('missing', 'default')).toBe('default');
  });

  it('저장된 값이 깨진 JSON이면 fallback을 돌려준다', () => {
    localStorage.setItem('broken', '{not json');
    expect(readStorage('broken', [])).toEqual([]);
  });

  it('저장소 쓰기가 실패해도 예외를 던지지 않는다', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => writeStorage('k', 1)).not.toThrow();
    spy.mockRestore();
  });
});
