import { useState } from 'react';
import type { GeneratedComponent } from '../types';
import { LivePreview } from './LivePreview';
import { CodeView } from './CodeView';

interface ComponentCardProps {
  component: GeneratedComponent;
  onRemove: (id: string) => void;
  onRegenerate: (prompt: string) => void;
  isLoading: boolean;
}

type Tab = 'preview' | 'code';

export function ComponentCard({ component, onRemove, onRegenerate, isLoading }: ComponentCardProps) {
  const [activeTab, setActiveTab] = useState<Tab>(
    component.status === 'streaming' ? 'code' : 'preview',
  );
  const [previewKey, setPreviewKey] = useState(0);

  // 생성 중이던 컴포넌트가 완료되면 미리보기 탭으로 전환한다.
  const [prevStatus, setPrevStatus] = useState(component.status);
  if (prevStatus !== component.status) {
    setPrevStatus(component.status);
    if (prevStatus === 'streaming' && component.status !== 'streaming') {
      setActiveTab('preview');
    }
  }
  const createdAt = component.createdAt.toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <article className="component-card">
      <div className="card-header">
        <div className="card-title-group">
          <time className="card-time">{createdAt}</time>
          <p className="card-prompt">{component.prompt}</p>
        </div>
        <div className="card-actions">
          <button
            className="btn-refresh"
            onClick={() => setPreviewKey((k) => k + 1)}
            title="미리보기 새로고침"
            aria-label="미리보기 새로고침"
          >
            ↻
          </button>
          <button
            className="btn-regenerate"
            onClick={() => onRegenerate(component.prompt)}
            disabled={isLoading}
          >
            {isLoading ? '생성 중...' : '재생성'}
          </button>
          <button className="btn-remove" onClick={() => onRemove(component.id)}>
            삭제
          </button>
        </div>
      </div>
      <div className="card-tabs" role="group" aria-label="보기 방식">
        <button
          className="tab"
          aria-pressed={activeTab === 'preview'}
          onClick={() => setActiveTab('preview')}
          // 생성 중인 코드는 미완성이라 컴파일하면 매번 구문 오류만 난다.
          disabled={component.status === 'streaming'}
        >
          미리보기
        </button>
        <button
          className="tab"
          aria-pressed={activeTab === 'code'}
          onClick={() => setActiveTab('code')}
        >
          코드
        </button>
      </div>
      <div className="card-content">
        {activeTab === 'preview' ? (
          <LivePreview key={previewKey} code={component.code} />
        ) : (
          <CodeView code={component.code} />
        )}
      </div>
    </article>
  );
}
