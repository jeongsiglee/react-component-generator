import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePersistentState } from './usePersistentState';

describe('usePersistentState', () => {
  it('저장된 값이 없으면 초기값으로 시작한다', () => {
    const { result } = renderHook(() => usePersistentState('k', 'init'));
    expect(result.current[0]).toBe('init');
  });

  it('저장된 값이 있으면 초기값 대신 그 값으로 시작한다', () => {
    localStorage.setItem('k', JSON.stringify('saved'));
    const { result } = renderHook(() => usePersistentState('k', 'init'));
    expect(result.current[0]).toBe('saved');
  });

  it('값을 바꾸면 localStorage에도 저장한다', () => {
    const { result } = renderHook(() => usePersistentState('k', 'init'));
    act(() => result.current[1]('changed'));
    expect(JSON.parse(localStorage.getItem('k')!)).toBe('changed');
  });

  it('언마운트 후 다시 마운트해도 마지막 값이 유지된다', () => {
    const first = renderHook(() => usePersistentState('k', 'init'));
    act(() => first.result.current[1]('changed'));
    first.unmount();
    const second = renderHook(() => usePersistentState('k', 'init'));
    expect(second.result.current[0]).toBe('changed');
  });
});
