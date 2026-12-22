import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComponentCard } from './ComponentCard';
import type { GeneratedComponent } from '../types';

const base: GeneratedComponent = {
  id: '1',
  prompt: '카드',
  code: 'const Card = () => <div>hi</div>;\nrender(<Card />);',
  createdAt: new Date('2026-12-22T01:00:00Z'),
};

function renderCard(component: GeneratedComponent) {
  const props = { onRemove: vi.fn(), onRegenerate: vi.fn(), isLoading: false };
  const utils = render(<ComponentCard component={component} {...props} />);
  return {
    ...utils,
    update: (next: GeneratedComponent) =>
      utils.rerender(<ComponentCard component={next} {...props} />),
  };
}

const tab = (name: string) => screen.getByRole('button', { name });

describe('ComponentCard 탭 전환', () => {
  it('생성 중에는 코드 탭이 선택되어 있고 코드가 보인다', () => {
    renderCard({ ...base, code: 'const Part', status: 'streaming' });
    expect(tab('코드')).toHaveAttribute('aria-pressed', 'true');
    expect(tab('미리보기')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('const Part')).toBeInTheDocument();
  });

  it('생성이 완료되면 자동으로 미리보기 탭으로 바뀐다', () => {
    const { update } = renderCard({ ...base, status: 'streaming' });
    update({ ...base, status: 'done' });
    expect(tab('미리보기')).toHaveAttribute('aria-pressed', 'true');
    expect(tab('코드')).toHaveAttribute('aria-pressed', 'false');
  });

  it('이미 완료된 컴포넌트는 처음부터 미리보기 탭이다', () => {
    renderCard({ ...base, status: 'done' });
    expect(tab('미리보기')).toHaveAttribute('aria-pressed', 'true');
  });

  it('status가 없는 이전 저장 데이터도 미리보기 탭으로 시작한다', () => {
    renderCard(base);
    expect(tab('미리보기')).toHaveAttribute('aria-pressed', 'true');
  });

  it('완료 후에는 사용자가 직접 코드 탭을 선택할 수 있다', async () => {
    const user = userEvent.setup();
    const { update } = renderCard({ ...base, status: 'streaming' });
    update({ ...base, status: 'done' });
    await user.click(tab('코드'));
    expect(tab('코드')).toHaveAttribute('aria-pressed', 'true');
  });

  it('생성 중에는 미완성 코드를 컴파일하지 않도록 미리보기 탭이 비활성이다', async () => {
    const user = userEvent.setup();
    renderCard({ ...base, status: 'streaming' });
    expect(tab('미리보기')).toBeDisabled();
    await user.click(tab('미리보기'));
    expect(tab('코드')).toHaveAttribute('aria-pressed', 'true');
  });

  it('생성이 끝나면 미리보기 탭이 다시 활성화된다', () => {
    const { update } = renderCard({ ...base, status: 'streaming' });
    update({ ...base, status: 'done' });
    expect(tab('미리보기')).toBeEnabled();
  });
});
