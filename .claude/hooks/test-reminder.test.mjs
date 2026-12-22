import { describe, it, expect } from 'vitest';
import { buildReminder } from './test-reminder.mjs';

const none = () => false;

describe('buildReminder', () => {
  it('대응하는 테스트가 없는 src 파일이면 테스트 파일 이름과 함께 경고한다', () => {
    const msg = buildReminder('src/utils/foo.ts', none);
    expect(msg).toContain('src/utils/foo.test.ts');
    expect(msg).toContain('tdd.md');
  });

  it('server 디렉토리도 대상이다', () => {
    expect(buildReminder('server/stream.ts', none)).toContain('server/stream.test.ts');
  });

  it('.tsx 파일은 .test.tsx를 안내한다', () => {
    expect(buildReminder('src/components/Card.tsx', none)).toContain('Card.test.tsx');
  });

  it('같은 이름의 .test.ts가 있으면 경고하지 않는다', () => {
    const exists = (p) => p === 'src/utils/foo.test.ts';
    expect(buildReminder('src/utils/foo.ts', exists)).toBeNull();
  });

  it('.tsx 컴포넌트는 .test.tsx 또는 .test.ts 어느 쪽이든 있으면 경고하지 않는다', () => {
    expect(buildReminder('src/components/Card.tsx', (p) => p.endsWith('Card.test.tsx'))).toBeNull();
    expect(buildReminder('src/components/Card.tsx', (p) => p.endsWith('Card.test.ts'))).toBeNull();
  });

  it('테스트 파일 자신을 수정할 때는 경고하지 않는다', () => {
    expect(buildReminder('src/utils/foo.test.ts', none)).toBeNull();
    expect(buildReminder('src/components/Card.test.tsx', none)).toBeNull();
  });

  it.each([
    'src/types/index.ts',
    'src/main.tsx',
    'src/test/setup.ts',
    'src/vite-env.d.ts',
    'src/App.css',
    'README.md',
    'vite.config.ts',
    '.claude/settings.json',
  ])('TDD 대상이 아닌 파일(%s)은 경고하지 않는다', (file) => {
    expect(buildReminder(file, none)).toBeNull();
  });

  it('윈도우 경로(역슬래시)와 절대 경로도 같게 처리한다', () => {
    const msg = buildReminder('C:\\work\\proj\\src\\utils\\foo.ts', none);
    expect(msg).toContain('foo.test.ts');
    expect(buildReminder('C:\\work\\proj\\src\\types\\index.ts', none)).toBeNull();
  });

  it('경로 일부로만 src가 들어간 파일(resources, mysrc)은 대상이 아니다', () => {
    expect(buildReminder('resources/foo.ts', none)).toBeNull();
    expect(buildReminder('mysrc/foo.ts', none)).toBeNull();
  });
});
