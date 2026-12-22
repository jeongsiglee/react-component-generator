export const MAX_PROMPT_LENGTH = 500;

export interface PromptValidation {
  valid: boolean;
  error?: string;
}

export function validatePrompt(prompt: string): PromptValidation {
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return {
      valid: false,
      error: `프롬프트는 ${MAX_PROMPT_LENGTH}자 이하로 입력하세요. (현재 ${prompt.length}자)`,
    };
  }
  return { valid: true };
}
