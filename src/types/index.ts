export type Provider = 'anthropic' | 'google';

export type ComponentStatus = 'streaming' | 'done';

export interface GeneratedComponent {
  id: string;
  prompt: string;
  code: string;
  createdAt: Date;
  /** 생성 중이면 'streaming'. 값이 없으면 완료된 것으로 본다(이전 버전에서 저장된 데이터 호환). */
  status?: ComponentStatus;
}

export type StreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; code: string }
  | { type: 'error'; error: string };
