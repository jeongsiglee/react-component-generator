---
name: create-pr
description: 현재 브랜치의 변경사항으로 GitHub Pull Request를 만든다. 프로젝트 성격에 따라 영문 또는 한국어 PR 템플릿을 골라 본문을 작성하고 `gh pr create`로 생성한다. 사용자가 "PR 만들어줘", "PR 올려줘", "풀리퀘 생성", "create a PR", "open a pull request"처럼 PR 생성을 요청하면, 스킬 이름을 직접 말하지 않아도 반드시 이 스킬을 사용한다. 인자로 base 브랜치나 언어(en/ko)를 줄 수 있다.
context: fork
---

# Create PR

현재 브랜치의 변경사항을 분석해 Pull Request를 만든다. 이 스킬은 fork된 서브 에이전트에서 실행되므로 대화 기록이 없다. 필요한 정보는 모두 git 저장소와 아래 인자에서 직접 얻는다.

인자: `$ARGUMENTS` (예: `base=develop`, `lang=en`, 추가 설명). 인자에 base 브랜치나 언어가 명시되어 있으면 그 값을 최우선으로 쓴다.

## 1. 사전 점검

PR은 외부에 공개되는 산출물이라 잘못 만들면 되돌리기 번거롭다. 만들기 전에 아래를 확인하고, 하나라도 어긋나면 PR을 만들지 말고 이유를 보고한 뒤 멈춘다.

- `git rev-parse --abbrev-ref HEAD`로 현재 브랜치를 확인한다. 기본 브랜치(main/master)에서는 직접 PR을 만들 수 없으므로 멈추고, 작업 브랜치를 만들어 달라고 보고한다.
- `git status --short`로 커밋되지 않은 변경이 있는지 본다. 있으면 임의로 커밋하지 말고 PR에 포함되지 않는다는 점을 최종 보고에 적는다.
- `gh auth status`로 로그인 상태를 확인한다.
- `gh pr list --head <현재 브랜치> --state open`으로 이미 열린 PR이 있는지 본다. 있으면 새로 만들지 말고 그 URL을 보고한다.
- base 브랜치는 인자 → `gh repo view --json defaultBranchRef` 순으로 정한다.
- base 대비 커밋이 0개이면 만들 PR이 없으므로 멈춘다.

## 2. 변경 내용 파악

`git log <base>..HEAD --oneline`과 `git diff <base>...HEAD --stat`으로 범위를 잡고, 필요한 파일만 `git diff <base>...HEAD -- <path>`로 읽는다. 커밋 메시지만 믿지 말고 실제 diff를 보고 요약한다. PR 본문은 리뷰어가 diff를 열기 전에 "무엇을, 왜 바꿨는지" 이해하게 해 주는 글이다.

## 3. 템플릿과 언어 선택

본문 템플릿은 다음 순서로 정한다.

1. **저장소 자체 템플릿**: `.github/pull_request_template.md`(또는 `.github/PULL_REQUEST_TEMPLATE/`, 루트의 `pull_request_template.md`)가 있으면 그것을 그대로 따른다. 프로젝트가 정한 형식이 우리 기본 템플릿보다 우선이다.
2. **번들 템플릿**: 없으면 `references/`의 템플릿을 쓴다. 영문 프로젝트면 [references/template-en.md](references/template-en.md), 한국 프로젝트면 [references/template-ko.md](references/template-ko.md)를 읽는다. 둘 중 하나만 읽는다.

언어는 아래 신호를 위에서부터 확인해 먼저 결론이 나는 쪽을 따른다. 리뷰어가 읽을 수 있는 언어로 써야 하기 때문에, 추측보다 저장소가 이미 쓰는 언어를 따르는 것이 안전하다.

1. 인자의 `lang=en` / `lang=ko`
2. `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`에 PR·커밋 언어 규칙이 있는 경우
3. 최근 병합된 PR 제목·본문 (`gh pr list --state merged --limit 5 --json title,body`)과 최근 커밋 메시지 (`git log -10 --format=%s`)의 언어
4. `README.md`의 언어와 이슈 템플릿의 언어
5. 위로 결론이 나지 않으면, 인자 문장이 한국어일 때 한국어, 아니면 영어

신호가 섞여 있으면(예: README는 영어, 최근 PR은 한국어) 더 최근에 사람이 쓴 PR·커밋을 우선한다. 어떤 신호로 어느 언어를 골랐는지는 최종 보고에 한 줄로 남긴다.

## 4. 본문 작성

- **제목**: 70자 안팎, 변경의 핵심을 한 줄로. 저장소가 Conventional Commits를 쓰면(`git log`로 확인) `feat:`, `fix:` 같은 접두어를 맞춘다. 제목 언어는 본문 언어와 같게 한다.
- **본문**: 선택한 템플릿의 섹션을 모두 채운다. 해당 없는 섹션은 지우지 말고 "해당 없음"/"N/A"로 둔다. 템플릿 구조를 유지해야 리뷰어가 항상 같은 자리에서 같은 정보를 찾는다.
- **사실만 쓴다**: 실행하지 않은 테스트를 통과했다고 쓰지 않는다. 테스트 항목은 실제로 돌린 것만 체크한다. 돌리지 않았다면 체크하지 않고 이유를 적는다.
- 이슈 번호가 브랜치명이나 커밋에 있으면 `Closes #N`으로 연결한다. 확실하지 않으면 넣지 않는다.
- 번들 템플릿은 맨 끝에 `🤖 Generated with [Claude Code](https://claude.com/claude-code)` 줄이 이미 있다. 저장소 자체 템플릿을 쓴 경우에는 이 줄을 본문 맨 끝에 직접 붙인다.

## 5. 생성

1. 본문을 임시 파일에 쓴다(셸 인용 문제와 특수문자 깨짐을 피하기 위해 `--body-file`을 쓴다).
2. 원격에 브랜치가 없거나 뒤처져 있으면 `git push -u origin <현재 브랜치>`로 올린다. 이 push는 PR 생성에 필요한 최소 동작이다. force push는 하지 않는다.
3. `gh pr create --base <base> --title "<제목>" --body-file <파일>`을 실행한다. 사용자가 draft를 요청했거나 인자에 `draft`가 있으면 `--draft`를 붙인다.
4. 임시 파일을 지운다. **PR을 merge하지 않는다.**

## 6. 최종 보고

메인 에이전트와 사용자에게 아래만 간결하게 전달한다.

- 생성된 PR URL
- 선택한 base 브랜치와 템플릿 언어, 그렇게 고른 근거 한 줄
- 포함되지 않은 커밋 안 된 변경이 있으면 그 사실
- 실패나 중단이 있었다면 원인과 사용자가 할 일
