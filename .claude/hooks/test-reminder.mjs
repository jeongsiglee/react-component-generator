// PostToolUse(Write|Edit) 훅: src/ 또는 server/의 구현 파일을 수정했는데 대응하는 테스트 파일이 없으면
// TDD 리마인더를 Claude의 컨텍스트에 넣는다. 차단하지 않는 권고이고 항상 exit 0 이다.
// jq 없이 동작하도록 Node로 작성했다.
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// TDD 대상 파일 안에서 제외할 것: 타입 정의, 진입점, 테스트 설정, 선언 파일 (.claude/rules/tdd.md 의 "불필요" 목록).
const SOURCE = /(?:^|\/)(?:src|server)\/(.+)\.(ts|tsx)$/;
const EXEMPT = [/\.d\.ts$/, /\.test\.(ts|tsx)$/, /(?:^|\/)types\//, /(?:^|\/)test\//, /(?:^|\/)main\.tsx$/];

/**
 * 구현 파일에 대응하는 테스트가 없으면 안내 문구를, 필요 없거나 이미 있으면 null을 돌려준다.
 * @param {string} filePath 수정된 파일 경로 (윈도우 역슬래시, 절대 경로 허용)
 * @param {(path: string) => boolean} exists 파일 존재 여부 확인 함수
 */
export function buildReminder(filePath, exists) {
  const path = filePath.replace(/\\/g, '/');
  const match = SOURCE.exec(path);
  if (!match || EXEMPT.some((re) => re.test(path))) return null;

  const base = path.slice(0, path.length - `.${match[2]}`.length);
  const candidates = [`${base}.test.ts`, `${base}.test.tsx`];
  if (candidates.some((candidate) => exists(candidate))) return null;

  const expected = `${base}.test.${match[2]}`;
  return (
    `TDD 리마인더: ${path} 에 대응하는 테스트(${expected})가 없습니다. ` +
    `비즈니스 로직, API, 유틸, 버그 수정이라면 테스트를 먼저 작성하세요 (.claude/rules/tdd.md). ` +
    `순수 UI, 타입, 설정이면 무시해도 됩니다.`
  );
}

async function main() {
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  try {
    const filePath = JSON.parse(input)?.tool_input?.file_path;
    if (typeof filePath !== 'string') return;
    const message = buildReminder(filePath, existsSync);
    if (message) {
      process.stdout.write(
        JSON.stringify({
          hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: message },
        }),
      );
    }
  } catch {
    // 훅 입력이 깨져도 작업을 막지 않는다.
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
