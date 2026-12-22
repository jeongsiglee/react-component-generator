import { describe, it, expect } from 'vitest';
import { validatePrompt } from './validatePrompt';

describe('validatePrompt', () => {
  it('정확히 500자인 프롬프트는 유효하다', () => {
    expect(validatePrompt('가'.repeat(500))).toEqual({ valid: true });
  });

  it('501자 이상이면 글자 수 제한 안내와 함께 무효 처리한다', () => {
    expect(validatePrompt('가'.repeat(501))).toEqual({
      valid: false,
      error: '프롬프트는 500자 이하로 입력하세요. (현재 501자)',
    });
  });
});
