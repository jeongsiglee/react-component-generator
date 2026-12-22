import { useState, useEffect } from 'react';
import { PromptInput } from './components/PromptInput';
import { ComponentCard } from './components/ComponentCard';
import { useComponentGenerator } from './hooks/useComponentGenerator';
import { usePersistentState } from './hooks/usePersistentState';
import { addToHistory } from './utils/promptHistory';
import { validatePrompt } from './utils/validatePrompt';
import type { Provider } from './types';
import './App.css';

const PROVIDER_CONFIG = {
  anthropic: { label: 'Anthropic', placeholder: 'sk-ant-...' },
  google: { label: 'Google', placeholder: 'AIza...' },
} as const;

function App() {
  const [apiKey, setApiKey] = usePersistentState('rcg:apiKey', '');
  const [showKey, setShowKey] = useState(false);
  const [provider, setProvider] = usePersistentState<Provider>('rcg:provider', 'google');
  const [history, setHistory] = usePersistentState<string[]>('rcg:history', []);
  const [notice, setNotice] = useState('');
  const [pendingPrompt, setPendingPrompt] = useState('');
  const [envKeys, setEnvKeys] = useState<Record<Provider, boolean>>({
    anthropic: false,
    google: false,
  });
  const { components, isLoading, error, generate, removeComponent, clearAll } =
    useComponentGenerator();

  useEffect(() => {
    fetch('/api/config')
      .then((res) => res.json())
      .then((data) => setEnvKeys(data.envKeys))
      .catch(() => {});
  }, []);

  const hasEnvKey = envKeys[provider];

  const handleGenerate = (prompt: string) => {
    if (!apiKey.trim() && !hasEnvKey) {
      setNotice(
        `${PROVIDER_CONFIG[provider].label} API 키가 없습니다. 왼쪽에 키를 입력하거나 .env에 설정하세요.`,
      );
      return;
    }
    const check = validatePrompt(prompt);
    if (!check.valid) {
      setNotice(check.error ?? '프롬프트가 올바르지 않습니다.');
      return;
    }
    setNotice('');
    setPendingPrompt(prompt);
    setHistory((prev) => addToHistory(prev, prompt));
    generate(prompt, apiKey || undefined, provider);
  };

  const handleProviderChange = (newProvider: Provider) => {
    setProvider(newProvider);
    setApiKey('');
    setNotice('');
  };

  const message = notice || error;

  return (
    <div className="app">
      <aside className="rail" aria-label="실행 설정">
        <p className="wordmark">
          컴포넌트
          <br />
          생성기
        </p>

        <div className="rail-group" role="group" aria-labelledby="provider-label">
          <span id="provider-label" className="rail-label">
            AI 제공자
          </span>
          <div className="segmented">
            {Object.entries(PROVIDER_CONFIG).map(([key, { label }]) => (
              <button
                key={key}
                type="button"
                className="segment"
                aria-pressed={provider === key}
                onClick={() => handleProviderChange(key as Provider)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="rail-group">
          <label htmlFor="api-key" className="rail-label">
            API 키
          </label>
          <div className="api-key-field">
            <input
              id="api-key"
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder={hasEnvKey ? '서버 키 사용 중' : PROVIDER_CONFIG[provider].placeholder}
            />
            <button
              className="btn-toggle-key"
              onClick={() => setShowKey(!showKey)}
              type="button"
              aria-pressed={showKey}
            >
              {showKey ? '숨기기' : '보기'}
            </button>
          </div>
          <p className={`key-status ${hasEnvKey ? 'key-status--ready' : ''}`}>
            {hasEnvKey
              ? '서버 .env 키를 쓰는 중입니다. 직접 입력하면 그 키가 우선합니다.'
              : '키를 입력하거나 서버 .env에 설정하세요.'}
          </p>
        </div>

        <p className="rail-count">
          만든 컴포넌트 <strong>{components.length}</strong>개
        </p>
      </aside>

      <main className="main">
        <PromptInput onGenerate={handleGenerate} isLoading={isLoading} history={history} />

        {message && (
          <div className="message" role="alert">
            {message}
          </div>
        )}

        <section className="results" aria-label="생성된 컴포넌트">
          {components.length > 0 && (
            <div className="results-header">
              <h2>생성된 컴포넌트</h2>
              <button className="btn-clear" onClick={clearAll}>
                전체 삭제
              </button>
            </div>
          )}

          {isLoading && !components.some((c) => c.status === 'streaming') && (
            <div className="loading-sheet" role="status">
              <p className="loading-prompt">
                <span>{pendingPrompt}</span>
              </p>
              <p className="loading-note">컴포넌트를 만드는 중입니다.</p>
            </div>
          )}

          {components.length === 0 && !isLoading && (
            <div className="empty-sheet">
              <h2>아직 만든 컴포넌트가 없습니다.</h2>
              <p>위에 원하는 화면을 한 문장으로 적고 생성하면, 이 자리에 미리보기와 코드가 쌓입니다.</p>
            </div>
          )}

          <div className="results-list">
            {components.map((component) => (
              <ComponentCard
                key={component.id}
                component={component}
                onRemove={removeComponent}
                onRegenerate={handleGenerate}
                isLoading={isLoading}
              />
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
