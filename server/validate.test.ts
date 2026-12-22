import { describe, it, expect } from 'vitest';
import { validateGenerateRequest } from './validate';

describe('validateGenerateRequest', () => {
  it('올바른 요청은 값을 정규화해서 돌려준다', () => {
    expect(
      validateGenerateRequest({ prompt: ' 카드 ', apiKey: 'k', provider: 'google' }),
    ).toEqual({ ok: true, value: { prompt: '카드', apiKey: 'k', provider: 'google' } });
  });

  it('provider를 생략하면 anthropic이 기본값이다', () => {
    const result = validateGenerateRequest({ prompt: '카드' });
    expect(result).toEqual({ ok: true, value: { prompt: '카드', provider: 'anthropic' } });
  });

  it('빈 문자열 apiKey는 없는 것으로 본다', () => {
    const result = validateGenerateRequest({ prompt: '카드', apiKey: '' });
    expect(result.ok && result.value.apiKey).toBeUndefined();
  });

  it.each([null, undefined, 'text', 42, []])('본문이 객체가 아니면(%j) 거부한다', (body) => {
    expect(validateGenerateRequest(body).ok).toBe(false);
  });

  it.each([undefined, '', '   ', 123, { a: 1 }, ['x']])('prompt가 비었거나 문자열이 아니면(%j) 거부한다', (prompt) => {
    const result = validateGenerateRequest({ prompt, provider: 'google' });
    expect(result).toEqual({ ok: false, error: '프롬프트를 입력하세요.' });
  });

  it('prompt가 500자를 넘으면 글자 수 안내와 함께 거부한다', () => {
    const result = validateGenerateRequest({ prompt: '가'.repeat(501) });
    expect(result).toEqual({
      ok: false,
      error: '프롬프트는 500자 이하로 입력하세요. (현재 501자)',
    });
  });

  it.each(['foo', '__proto__', 'constructor', 7, null])('허용되지 않은 provider(%j)는 거부한다', (provider) => {
    const result = validateGenerateRequest({ prompt: '카드', provider });
    expect(result.ok).toBe(false);
  });

  it.each([123, {}, ['k'], true])('apiKey가 문자열이 아니면(%j) 거부한다', (apiKey) => {
    const result = validateGenerateRequest({ prompt: '카드', apiKey });
    expect(result.ok).toBe(false);
  });
});
