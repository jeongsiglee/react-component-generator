import { validatePrompt } from '../src/utils/validatePrompt';

export type Provider = 'anthropic' | 'google';

export interface GenerateRequest {
  prompt: string;
  apiKey?: string;
  provider: Provider;
}

export type ValidationResult =
  | { ok: true; value: GenerateRequest }
  | { ok: false; error: string };

/**
 * 생성 요청 본문을 런타임에서 검증한다. TypeScript 타입 단언은 외부 입력을 막아 주지 않는다.
 * provider는 화이트리스트로만 받는다. 객체 키 조회(ENV_KEYS['__proto__'])로 새는 것을 막기 위해서다.
 */
export function validateGenerateRequest(body: unknown): ValidationResult {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, error: '요청 본문이 올바르지 않습니다.' };
  }
  const { prompt, apiKey, provider = 'anthropic' } = body as Record<string, unknown>;

  if (typeof prompt !== 'string' || !prompt.trim()) {
    return { ok: false, error: '프롬프트를 입력하세요.' };
  }
  const trimmed = prompt.trim();
  const length = validatePrompt(trimmed);
  if (!length.valid) {
    return { ok: false, error: length.error ?? '프롬프트가 올바르지 않습니다.' };
  }

  if (provider !== 'anthropic' && provider !== 'google') {
    return { ok: false, error: '지원하지 않는 AI 제공자입니다.' };
  }

  if (apiKey !== undefined && typeof apiKey !== 'string') {
    return { ok: false, error: 'API 키 형식이 올바르지 않습니다.' };
  }

  return {
    ok: true,
    value: { prompt: trimmed, provider, ...(apiKey ? { apiKey } : {}) },
  };
}
