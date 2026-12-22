import { useState } from 'react';

interface PromptInputProps {
  onGenerate: (prompt: string) => void;
  isLoading: boolean;
  history?: string[];
}

const EXAMPLES = [
  'SaaS 관리자용 KPI 카드 3개. 매출, 활성 사용자, 전환율을 비교 가능한 형태로 표시',
  '설정 페이지의 알림 토글 패널. 이메일, 슬랙, 주간 리포트 옵션 포함',
  '검색 필터 바. 상태, 담당자, 날짜 범위를 선택하고 결과 수를 보여주는 UI',
  '온보딩 체크리스트. 5단계 진행률과 완료/대기 상태를 보여주는 카드',
  '요금제 비교 카드 3개. 추천 플랜을 강조하고 CTA 버튼 포함',
  '테이블 행 상세보기 패널. 선택한 고객의 기본 정보와 최근 활동 표시',
];

export function PromptInput({ onGenerate, isLoading, history = [] }: PromptInputProps) {
  const [prompt, setPrompt] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim() && !isLoading) {
      onGenerate(prompt.trim());
    }
  };

  const handleExampleClick = (example: string) => {
    setPrompt(example);
  };

  return (
    <section className="prompt-section" aria-labelledby="prompt-title">
      <h1 id="prompt-title" className="prompt-title">
        무엇을 만들까요?
      </h1>
      <form onSubmit={handleSubmit} className="prompt-form">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="예: 고객 목록 위에 들어갈 검색 필터 바. 상태, 담당자, 날짜 범위로 거를 수 있어야 해."
          className="prompt-textarea"
          aria-label="만들 컴포넌트 설명"
          rows={3}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              handleSubmit(e);
            }
          }}
        />
        <div className="prompt-actions">
          <button
            type="submit"
            className="btn-generate"
            disabled={!prompt.trim() || isLoading}
          >
            {isLoading ? (
              <span className="loading-spinner">생성 중...</span>
            ) : (
              '컴포넌트 생성'
            )}
          </button>
          <span className="prompt-hint">Ctrl + Enter로도 생성할 수 있습니다.</span>
        </div>
      </form>
      {history.length > 0 && (
        <div className="prompt-examples">
          <p className="examples-lead">최근에 쓴 프롬프트</p>
          <ul>
            {history.map((item) => (
              <li key={item}>
                <button
                  className="example-line"
                  onClick={() => handleExampleClick(item)}
                  type="button"
                >
                  {item}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="prompt-examples">
        <p className="examples-lead">막막하면 이 문장으로 시작해 보세요.</p>
        <ul>
          {EXAMPLES.map((example) => (
            <li key={example}>
              <button
                className="example-line"
                onClick={() => handleExampleClick(example)}
                type="button"
              >
                {example}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
