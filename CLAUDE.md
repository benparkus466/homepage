# Parkus — 개인 사이트 (handoff)

현재 편집에는 [AGENTS.md](AGENTS.md)와 [QUATERNIO 표기법](src/notation.xml)을 적용한다. 아래의 예전 대문과 디자인 설명은 보관된 판의 기록이다.

**의존성 0개의 정적 사이트(static site)**. 프레임워크 없음. 빌드는 표준 라이브러리만 쓰는 `build.py` 하나(아래 '빌드와 실행'). 이 문서를 먼저 읽고 작업할 것.

목적: 인사담당자·기술 쪽 독자가 작업물을 빨리 파악하고, 모든 작품이 **이름·날짜·범위가 정해진 규격 단위**로 색인되어 인용·평론 대상이 되게 함.

## 현재 사이트 구성

- 본부중대 `/hq/`에는 대문, `index/`, `wiki/`, `contact/`, `cv/`, `archives/`, `value/`(호가와 입찰), `design/`(디자인 철학)가 있다. 사이트 루트는 `/hq/`로 연결한다.
- 실증 1중대 `/1co/`, 이론 2중대 `/2co/`, 문학 3중대 `/3co/`는 각자의 작품 목록과 `#rules`를 둔다. 작품 원본은 해당 중대의 `w/` 폴더에 둔다.
- 한국어판은 `/ko/` 아래 같은 경로를 사용한다. 예전 주소는 `public/_redirects`에서 이어 주고, 동결본은 기존 `/archive/ARCHIVE-*/` 주소를 유지한다.

## 이전 사이트 구성 (보관 기록)

```
FRONT PAGE (front matter)  parkuslabs.com          → 인터랙티브 대문(3판) → 스크롤 끝나면 WELCOME
  PROJECTS
    Economics             (ID: PROJECTS-ECONOMICS-…)
      Research Proposals    (topic, ID에는 안 들어감)
    Applicative AI        (ID: PROJECTS-APPLIEDAI-…)
      VPMS                  (topic)
      Narrative             (topic)
    Business Strategies   (ID: PROJECTS-STRATEGY-…)
  ESSAYS                  ("Essays & Ideas" 아님 — 사용자 결정으로 Essays 유지)
    Post-AGI World        (ID: ESSAYS-POSTAGI-…)   (The XVI Manifesto는 2026-12-01 사용자 요청으로 삭제)
    Philosophy            (ID: ESSAYS-PHILOSOPHY-…)
  MISCELLANY              (/letters/ 임프린트. 글자는 사이트 공통 네 단위 — 2026-12-10 세리프 테마 폐지)
    Prose · Poems · Novels  (ID: MISC-PROSE / MISC-POEMS / MISC-NOVELS)
  WELCOME                 (대문 바로 아래 #welcome. 큰 제목 하나 + "For recruiters — read the CV ↓ and ▲ Projects" 한 줄.
                           'readme'는 사용자 비유일 뿐 — 사이트에 쓰지 말 것. philosophy 등 다른 독자용 줄은 사용자가 나중에 씀)
WIKI       /wiki/      개념 용어집 (예전 concepts.html → _redirects로 /wiki/ 301)
INDEX      /index/     모든 작품 트리 + 검색 + 카테고리 필터 ("find articles"). 보관본은 빠짐
ARCHIVES   /archive/   사이트의 예전 버전들 — 푸터 '사이트' 열에만 링크(2026-11-30 사용자 결정. 상단 메뉴·Index에는 없음). noindex(_headers + meta)는 유지
CONTACT    /contact/   이메일·LinkedIn·GitHub, 문의 양식 Talk to us(worker/letters.js가 받아 저장)
CV         /recruiters/  맨 위 "CV PDF" 원클릭 버튼(cv/cv.pdf) + 포트폴리오 책장. /cv/ → /recruiters/ 301
KO         /ko/        한국어판: 대문·색인·위키·연락처·채용 페이지. 작품은 원문 그대로 두되 FX Spread, The Great Sleep, A Walk Without Memory, Common Beliefs만 번역판이 있음(2026-12-31).
                       최상위 카테고리만 한국어 이름(2026-11-30 사용자 결정): Projects=실증, Essays=이론, Miscellany=문학
                       (catalog.xml의 title-ko). 하위·topic 이름은 영어. UI: 연락처, 이력서, 갱신일, 대문 쪽지는 data-head/data-sub
```

상단 바 = `로고 · EN/한 · Menu`. Menu(`<details class="menu">`, JS 없이도 열림)는 전지 한 장: Projects(그림)·Essays·Miscellany·HQ 네 칸(2026-12-27 사용자 결정, 규칙은 AGENTS.md).
푸터 = 사이트 지도 열(Projects/Essays/Miscellany/사이트/다른 곳) + 맨 아래 줄(로고·↑ 맨 위로, 가운데 정렬). 둘 다 build.py가 catalog.xml에서 만듦.
푸터 카테고리 이름 뒤에 정삼각형·원·정사각형(선만, 대문 색, 글자 가운데에 작게. build.py `FOOT_SHAPES`). 이름 둘레 약 10px 안에 마우스가 오면
도형이 색으로 채워지고 그 안의 글자는 흰색(2026-11-30 사용자 결정). 터치는 누를 때(:active), 키보드는 focus. 대문 쪽지 제목(한국어)은 애플 한국어 글꼴 목록(SF Pro KR → 시스템 → 맑은 고딕).

## 빌드와 실행 (2026-11-30 도입, 사용자 승인)

```bash
python build.py                                   # src/pages → public/ HTML 생성 (표준 라이브러리만, 의존성 0)
python build.py --check                           # public/이 최신인지 확인만 (다르면 exit 1)
python -m http.server 8000 --directory public     # → http://localhost:8000
```
- **HTML 페이지는 손으로 고치지 말 것.** `src/pages/<경로>`(public/과 같은 경로)를 고치고 `python build.py`. 생성된 파일 맨 위에 "Built by build.py" 주석이 있음. GitHub 웹 편집기로 public/의 HTML을 고치면 다음 빌드에 덮어써짐.
- 빌드가 하는 일: ① `src/partials/`(head·header·footer)를 모든 페이지에 넣음 ② `catalog.xml` → Index 트리·Wiki·스펙 시트·개념 링크·숫자를 **정적 HTML로 미리 그림**(JS 없이도 내용이 다 있음, 검색엔진 대응, 깜빡임 없음) ③ `<title>`·description·canonical·Open Graph 태그(작품 페이지는 `<title>`과 `<answer>`, 없으면 `<scope>`).
- 페이지 맨 위 front matter(`---` 사이)로 title·description·work·current·scripts·styles 등을 지정. 키 목록은 `build.py` 맨 위 주석.
  `styles: propositions` = 그 페이지만 `css/propositions.css`를 style.css 뒤에 더 읽음(자체 디자인이 있는 작품용).
- HTML 페이지와 `public/css/palette.css`는 빌드가 생성한다. 노트 문법과 팔레트는 `src/notation.xml`, 글의 원문은 `src/notes/`를 사용한다. 이전 판의 보관본은 그대로 둔다.
- catalog.xml 오류(ID 형식, 없는 코드, 중복 ID, 없는 `<listed>` 자리)는 빌드 실패. 경고: 없는 개념, 페이지 없는 작품, draft 이상인데 `<question>/<answer>/<use>` 빠짐.
- 이후 feed.xml(뉴스레터, Phase 5)도 build.py에 함수 하나로 추가할 것.
- 줄바꿈은 LF(`.gitattributes`).

## 저장소 구조 (GitHub = 유일한 원본)

```
public/          사이트 그 자체. 공개되는 건 이 폴더뿐 (아래 '파일 구조'의 경로는 전부 public/ 기준)
src/pages/       HTML 페이지 원본(내용만 + front matter). public/과 같은 경로
src/partials/    head.html, header.html, footer.html — 모든 페이지 공통
src/site.json    사이트 이름, 주소(base_url), 소셜 링크(빈 값이면 안 보임), 한국어 글꼴(fonts_ko)
src/i18n.json    상단 바·푸터·색인·스펙 시트의 UI 낱말, en/ko (한쪽에 빠진 키가 있으면 빌드 실패)
src/pages/ko/    한국어 페이지 원본. ko 페이지의 링크는 자동으로 /ko/ 쪽을 가리킴(없는 페이지는 영어판)
build.py         위 '빌드와 실행'
wrangler.jsonc   Cloudflare 설정: public/만 배포, 없는 주소 → 404.html
CLAUDE.md  README.md  design-source/  docs/  .claude/   내부용, 배포 안 됨
```

## 색인 체계 (사용자가 정함 — 바꾸지 말 것)

```
ID = [최상위 카테고리]-[하위 카테고리]-YYYYMMDD      예) ESSAYS-POSTAGI-20261129
```

- 3단 구조에서 ID의 '하위' 자리는 **중간 단계**(Economics / Applicative AI / Business Strategies …). 그 아래 topic(VPMS, Narrative, Research Proposals)은 메뉴·Index에만 표시(사용자 결정).
- 코드는 `catalog.xml`의 `<category code>` / `<sub code>`에 선언(대문자·숫자만, 하이픈 금지). 코드 이름(APPLIEDAI, STRATEGY, POSTAGI …)은 Claude가 고른 것 — 바꿔도 됨(바꾸면 해당 ID·파일 이름도 같이).
- 날짜 = 작품의 날짜.
- **ID = 파일 이름**(`w/<ID>.html`). 발행(issued) 후에는 ID를 바꾸지 말 것(링크·인용이 깨짐).

## catalog.xml (유사 XML 문법)

사이트의 유일한 색인. Index, 스펙 시트, 인용문, 개념 링크가 전부 여기서 나옴(`build.py`가 빌드할 때 읽어 HTML로 미리 그림. 브라우저는 catalog.xml을 읽지 않음). 문법 설명은 파일 맨 위 주석. 요약:

```xml
<category code="PROJECTS" title="Projects" title-ko="실증" shelf="work">     <!-- shelf: work(/w/) | letters(/letters/w/) | archive(/archive/); title-ko = 한국어 페이지의 이름 -->
  <sub code="APPLIEDAI" title="Applicative AI">              <!-- ID 단계. sub에 shelf를 주면 카테고리 값을 덮어씀 -->
    <topic code="NARRATIVE" title="Narrative"/>              <!-- 3단계: 메뉴·Index에만 -->
  </sub>
</category>
<work id="ESSAYS-POSTAGI-20261129" status="planned" [version] [topic="…"]>   <!-- status: planned|draft|issued|revised|archived -->
  <title/> <kind/> <scope/> <note/>
  <question/> <answer/> <use/>                               <!-- 세 가지 what: 어떤 질문에 답하나 / 한 줄 결론 / 누구에게 어디에 쓸모.
                                                                  작품 페이지 제목 아래 상자로, Index 행에 "Q." 줄로 나옴 -->
  <file href="files/X.pdf"/>                                 <!-- 선택: 작품 파일. 스펙 시트에 "Open the PDF" -->
  <!-- <work portfolio="yes"> → /recruiters/ 책장에 표지로 꽂힘(최신순). <work lang="ko"> → 한국어로 쓴 작품 -->
  <listed in="PROJECTS.APPLIEDAI.NARRATIVE"/>                <!-- 다른 자리에도 교차 등재 (원래 페이지로 연결) -->
  <uses ref="semiotic-density"/>
</work>
<concept id="semiotic-density">
  <term lang="en">Semiotic density</term> <term lang="ko">기호 밀도</term> <gloss/>
</concept>
```

src/pages 안에서 쓰는 태그·속성(`build.py`가 내용을 채우고, `js/catalog.js`는 검색·필터·hover 카드·복사 버튼만 담당):

| 태그 | 하는 일 |
|---|---|
| `<pv-term ref="semiotic-density">기호 밀도</pv-term>` | 위키백과식 파란 개념 링크. 마우스 올리거나 Tab → 정의 카드, 클릭 → `wiki/#id`. catalog에 없는 ref는 회색 점선. `at="telos-agency"`를 더하면 그 문서의 해당 절로 감(카드 없음) |
| `<pv-work id="…"></pv-work>` | 작품 스펙 시트: ID(복사), 제목, 위치(카테고리›하위›topic), 종류, 날짜, 버전, 상태, 범위, 교차 등재, 개념, **인용문(복사)** |
| `<div data-tree></div>` (+`data-shelf`, `data-search`, `data-filters`) | Index 트리. URL `#PROJECTS`, `#PROJECTS.APPLIEDAI`, `#PROJECTS.APPLIEDAI.NARRATIVE`로 해당 위치에 이동·필터 |
| `<div data-concepts></div>` | Wiki |
| `<b data-meta="updated|count"></b>` | 갱신일, 작품 수(`data-shelf`로 한정 가능) |
| `<div data-bookshelf></div>` | `portfolio="yes"` 작품을 책 표지로(사이트에서 유일한 입체 표면: 책등 홈, 광택, 그림자, 마우스 hover 시 들림+기울기) |

`data-shelf`는 `all` 또는 공백으로 나눈 목록(`work letters archive`). Index는 `work letters`(보관본 제외).

사용 예시는 `examples/markup.html`, 긴 글 타이포그래피 견본은 `examples/typography.html`(둘 다 noindex).

## 새 작품 추가법

1. `catalog.xml`에 `<work>` 추가(필요하면 `<sub>`/`<topic>` 선언). 다른 자리에도 보이게 하려면 `<listed in="…"/>`.
   draft 이상이면 `<question>`·`<answer>`·`<use>` 세 가지를 채울 것(빠지면 빌드 경고). `<answer>`가 공유 미리보기(og:description)가 됨.
2. 소속 중대의 `src/pages/1co/w/<ID>.html`, `src/pages/2co/w/<ID>.html`, 또는 `src/pages/3co/w/<ID>.html`에 원본을 둔다. 문학 작품에는 `body_class: letters`를 붙인다. front matter의 `work: <ID>`와 `<pv-work id>`를 지정하고 `.work__body`에 본문을 작성한다.
3. 본문의 개념은 `<pv-term ref>`로 감싸고, 새 개념이면 `<concept>` 추가. 작품의 `<uses>`에도 넣으면 Wiki에 "Appears in"으로 역링크됨.
4. `python build.py` → 로컬 확인 → 커밋 → GitHub push(아래 '배포').

## 파일 구조

```
index.html              첫 화면 = 인터랙티브 대문(3판) → Welcome(#welcome). 판 링크: Projects → index/#PROJECTS,
                        Essays → index/#ESSAYS, Miscellany → letters/
index/index.html        INDEX: 검색 + 카테고리 칩 + 트리(카테고리›하위›topic)
wiki/index.html         WIKI: 개념 용어집
archive/index.html      ARCHIVES: 보관본 목록
contact/index.html      CONTACT, 문의 양식(css/contact.css, js/contact.js)
recruiters/index.html   채용 담당자 페이지: CV PDF 원클릭 버튼 + 포트폴리오 책장
cv/cv.pdf               CV (2026-11-30 "Resume demo" 판을 넣음 — "[Month Year]" 자리표시자가 남아 있으니 배포 전 교체)
ko/…                    한국어판 (위 '사이트 구성')
examples/fonts-ko.html  한국어 글꼴 비교 견본(noindex). 사용자가 직접 고를 것
letters/index.html      MISCELLANY 임프린트
letters/w/<ID>.html     Miscellany 작품 페이지 (현재 없음)
w/<ID>.html             main 작품 페이지: ESSAYS-PHILOSOPHY-20261130(draft, 아래)
archive/ARCHIVE-LANDING-20261029/   parkuslabs.com에 있던 Parkus Labs 카드 페이지 — 동결
archive/ARCHIVE-LANDING-20261128/   원본 2패널 첫 화면(Essays/Technologies, 디자인 handoff, 미공개) — 동결, 자체 CSS/JS
archive/ARCHIVE-LANDING-20261129/   3패널 세로 첫 화면(처음 공개된 버전) — 동결, 자체 CSS/JS
archive/ARCHIVE-SITE-20261129/      빌드 도입 전 사이트 전체(커밋 d150eb6) — 동결. 자체 catalog.xml·CSS·JS, 목록은 브라우저가 그림.
                                    _headers·_redirects·404.html은 뺌. 같은 날짜의 대문 ID가 이미 있어 하위 코드 SITE를 새로 씀
404.html                없는 주소용. 어느 깊이에서도 뜨므로 절대경로(/css/...) 사용
css/style.css           공용 스타일. body.letters = Miscellany 테마, body.home = 대문
css/propositions.css    "Proposition Browser" 창 디자인(흰 종이·검은 선·고정폭 목차=디테일·Helvetica 본문). .pb 안에만 적용.
js/propositions.js      그 창의 목차에서 URL #proposition-… 항목을 현재 위치로 표시
js/catalog.js           미리 그려진 HTML에 동작만 붙임: Index 검색·칩·#위치, Wiki #강조, 개념 hover 카드(data-* 속성), 복사 버튼, 헤더 높이(--header-h)
js/tiles.js, js/main.js 대문 타일 엔진·판 반응 (아래 '현재 대문')
js/pixel-mode.js        픽셀 놀이터: 대문에서 2.5초 멈추면 열림(PAUSE_MS). 마우스=커서 피함, 터치=손가락 피함(스크롤 중에도),
                        탭/클릭=폭발+고리, 폰 기울이기=픽셀이 기울어짐(iOS 등은 아래 "Tilt" 버튼으로 권한 요청).
                        "Back to site"는 위 가운데 흰 버튼. reduced-motion이면 기울이기 끔
_headers                Cloudflare 보안 헤더(외부에 노출 안 됨)
_redirects              /concepts.html → /wiki/
favicon.svg
examples/markup.html    태그 사용 예시(noindex)
(저장소 최상위) design-source/Main.dc.html   원본 Claude Design 파일. 수정 금지, 배포 안 함
(저장소 최상위) docs/                   원본 스크롤 연출 미리보기 이미지. 배포 안 함
```

상단 바·푸터는 `src/partials/header.html`·`footer.html` 한 곳에만 있음. 고친 뒤 `python build.py`.

보관본(`archive/ARCHIVE-…/`)은 **수정 금지**. 공개 당시 그대로 동결한 것이고, 왼쪽 아래 "ALL VERSIONS" 배지만 추가함. 보관본 안의 메뉴 링크는 당시 주소라 지금은 404로 감(보관본의 성격상 의도된 것). 사이트 전체 보관본(ARCHIVE-SITE-…)은 안쪽 링크가 상대 경로라 보관본 안에서 돌아다닐 수 있음. `.gitattributes`가 보관본 폴더의 줄바꿈 변환을 막음(-text).

## 보관본의 디자인 의도 (당시 사용자 결정)

- **개념 링크는 파란색**(`#0000FF`), 위키백과처럼 평소 밑줄 없음 + hover 밑줄 + 정의 카드.
- **색**: palantir.com처럼 흑백 기본 + 포인트 두 색. `#0000FF`(Essays 쪽, 개념 링크), `#088F8F`(Projects 쪽). 카테고리 색: PROJECTS 청록, ESSAYS 파랑, MISC 검정, ARCHIVE 회색(`#a1a1a6`).
- 말랑한 플라스틱 질감은 필터 칩·복사 버튼에만. 대문 판은 평평함(아래 '현재 대문').
- 범위 기본값은 한국이 아니라 **글로벌** — 카피는 영어. 개념은 en/ko 두 표기.
- 섹션 이름: Projects / Essays / Miscellany (Miscellany 확정, "Others" 아님. "Essays & Ideas" 아님).
- CV는 상단 바에 반드시 있음.

## 디자인 규칙 (Phase 0, 2026-11-30) — 새 스타일은 `css/style.css` 맨 위 토큰에서 고를 것

- **글자 = 네 단위뿐 (2026-12-10 사용자 확정, 표기 문법 디자인 시스템과 같은 규칙)**. 모든 글자 요소는 정확히 하나에 속함.
  `css/style.css` 맨 끝 "Type units"가 글꼴·크기·대소문자·자간을 정하는 유일한 곳(다른 규칙은 굵기·줄 간격만).
  | 단위 | 글꼴 | 대소문자 | 크기 | 쓰는 곳 |
  |---|---|---|---|---|
  | 1 헤더 | Parkus Blackboard | **반드시 ALL CAPS** | `--fs-header` 3.5556rem(56.9px) | 페이지 제목(`.page h1`), 페이지당 하나. 로고도 이 글꼴·대문자(크기는 로고 크기) |
  | 2 제목 | Helvetica 700 | 입력한 그대로 | `--fs-title` = 본문 × 4.1743(75.1px) | 작품 제목만(`h1#work-title`, 에세이 창 제목) |
  | 3 본문 | Helvetica 400 | 입력한 그대로 | `--fs-body` 1.125rem(18px) | 읽는 글, 페이지의 섹션 제목(`.page h2`, 700 — 2026-12-10 사용자 결정: 헤더가 가장 커야 함), 목록의 항목 이름(h3, 700), 메뉴·버튼·푸터 |
  | 4 디테일 | 고정폭 산세리프(IBM Plex Mono), 작게 | **ALL CAPS** (`or`만 소문자) | `--fs-detail` 0.84375rem(13.5px) | ID·날짜·그림 및 표 캡션·분류 태그·상태·라벨·메타·인용문·상단 메뉴 |
  날짜(`time[datetime]`), 캡션(`figcaption`, `caption`), 인라인 분류 태그(`.notation-tag`)는 `--mono`를 공통 적용한다.
  **분류 태그(`[바] 지식 학습`, `[나] 철학` …)는 내부 분류라 프로젝트·에세이 등 공개 페이지에 표기 금지(2026-12-24 사용자 확정).** 규칙 페이지와 `/examples/notation.html`만 예외. 빌드(`check_type_marks`)가 막음.
  제목 : 본문 = 4.55 : 1.09 ≈ 4.1743 고정(ESSAYS-PHILOSOPHY-20261130의 에세이 제목 대 명제 본문, 넓은 화면 기준). `--fs-body`를 바꾸면 제목이 따라감.
  예외: 좁은 화면에서는 헤더에 10vw, 제목에 15vw 상한을 적용한다. 로고·언어 스위치·테마 버튼은 자기 크기의 표식(글꼴·대소문자만 단위를 따름). 코드(`code`, `pre`)는 고정폭, 본문 속에서는 대소문자 유지.
  Parkus Blackboard는 TeX Gyre Termes Math의 블랙보드 볼드를 영문 대문자에 매핑한 웹폰트다. 웹폰트가 로드되지 않으면 Georgia, 한글은 한국어 명조를 사용한다. Helvetica가 없으면 Arial을 사용한다.
- **한 줄 길이**: 영문 `--measure 65ch`(45~75자), 한국어 `--measure-ko 36em`(약 36자). `:lang(ko)`는 `word-break: keep-all`.
- **세로 리듬**: `.work__body` 안의 모든 간격 = 본문 한 줄(`--rhythm`)의 배수. 제목 위 2줄·아래 0.5줄, 문단 사이 1줄.
- **모션**: 곡선 `--ease-out`(기본: 빠르게 나가서 부드럽게 안착) / `--ease-in-out` / `--ease-spring`(약 6% 넘침, `linear()` 스프링). 시간 `--dur-fast 150 / base 250 / slow 400 / calm 600ms`. 새 transition은 이 토큰만 씀.
- **마우스 vs 터치**: `:hover` 규칙은 CSS 맨 아래 `@media (hover: hover) and (pointer: fine)` 블록에만. 터치는 각 규칙 옆의 `:active`. JS 쪽은 `pointerType`으로 구분(main.js).
- **상호작용 상태 4종**: 기본 / hover(마우스만) / active(누름) / focus-visible(키보드, 파란 3px 외곽선)을 세트로 만들 것.
- **명도 대비(WCAG AA 4.5:1)**: `--faint #646469`(4.7:1). 작은 청록 글씨는 `--teal-ink #056b6b`(`--teal #088F8F`은 3.2:1이라 도형·막대·큰 글씨에만). 카테고리 글씨색은 `--c-ink`, 장식색은 `--c`.
- **prefers-reduced-motion**: CSS는 모든 transition/animation을 끔. JS 모션(판 기울기, 메모 들림, 픽셀 놀이터)은 각자 같은 미디어 쿼리를 확인. 대문 타일은 스크롤을 따라서만 바뀌므로(스스로 움직이지 않음) 그대로 둠.

## 배포 (GitHub → Cloudflare Workers 자동 배포)

- GitHub 저장소: `benparkus466/homepage`. 이 폴더가 그 로컬 사본(git 연결됨). 커밋 → `git push origin main` → Cloudflare가 1분 안에 자동 배포.
- 사용자 확정 전에는 push하지 말 것: 로컬 데모(`localhost:8000`)로 보여주고 "deploy" 확인 후 push.
- Cloudflare Worker `homepage1`이 이 저장소 + `parkuslabs.com`에 연결됨. `wrangler.jsonc`의 `name`도 `homepage1`.
- 예전 Worker `homepage`(빌드 실패), `tiny-forest-7e1c`(테스트), `green-king-f42e`(예전 Parkus Labs 카드 — `archive/ARCHIVE-LANDING-20261029/`로 보관)는 지워도 됨.
- 도메인: Worker → Settings → Domains & Routes → Custom domain.
- Mathematics and Its Applications(`/maths/`, 2026-12-26): 디자인 문법 밖의 페이지. `public/maths/`에 바로 쓰고, 지도와 그물의 자리(`fields.js`, `places.js`), 기호 글꼴, 스캔 사진(`head.webp`)은 `src/maths/`의 스크립트로 만든다(`python src/maths/out.py 5`, `outweb.py 1`, `font.py`, `head.py`). 논리식을 고치면 `node src/maths/named.mjs`로 모든 글자가 설명되었는지 확인한다. 스캔 사진에는 국립의학도서관 출처 문구가 있어야 한다.
- Intaglio Press(`intaglio.parkuslabs.com`, 2026-12-13): 판화 도구 단독 페이지. 원본은 `src/intaglio/index.html`(틀·스타일)과 `press.js`(동작), 샘플 사진은 `public/intaglio/samples/`(메타데이터 제거). `build.py`가 한 장짜리 `public/intaglio/index.html`로 묶는다. 배포는 별도 Worker `intaglio`(설정 `intaglio/wrangler.jsonc`, 저장소 연결 시 루트 디렉터리 `intaglio`)가 `public/intaglio/`만 올린다. 본 사이트 Worker에는 코드를 넣지 않는다(`_redirects`·`_headers`가 Worker 응답에는 적용되지 않음).

## 알려진 한계 / TODO

- [ ] 작품: The Good and the World of Ideas(ESSAYS-PHILOSOPHY-20261130, draft —
      2026-12-01 본문을 사용자의 16명제 새 판(오타·문법만 교정)으로 교체, 구분선 "— —"·"—TELOS—" 포함. 이전 14명제 판은 git 기록에. <question>/<answer>/<use>는
      사용자가 쓸 것(빌드 경고). ID 날짜는 임시로 배포일 → issued 전에 실제 날짜로). 나머지 분류는 비어 있음("No entries yet.").
- [ ] CV는 "Resume demo" 판: "[Month Year] – Present" 자리표시자가 남음 → 확정본으로 교체 후 배포. 개념은 `semiotic-density` 하나, 정의 미작성.
- [ ] 문의 양식(Talk to us)은 글이 와도 알림이 없음. Cloudflare 대시보드에서만 보임. 양식은 내리지 말 것(2026-12-31 사용자 결정) → 메일 알림을 붙일 것.
- [ ] 한국어 글꼴: 사용자가 `examples/fonts-ko.html`에서 고른 뒤 `src/site.json` → `fonts_ko`(sans=고딕, serif=명조·바탕)에 적고 빌드. 비어 있으면 시스템 글꼴.
- [ ] YouTube 링크 없음(site.json의 youtube가 비어 있으면 안 보임).
- [ ] Phase 5 뉴스레터(Buttondown + feed.xml) 보류 — build.py에 feed 함수만 추가하면 됨.
- [x] 목록·스펙 시트를 JS로 그리던 문제 → build.py가 정적 HTML로 미리 그림(2026-11-30). JS가 꺼지면 검색·필터·hover 카드만 안 됨.
- [x] 공유 미리보기 그림: `src/plates/share.py`가 `public/images/share/`에 만듦. 손으로 만든 페이지에 canonical·og:image·og:site_name이 없으면 빌드가 실패함(2026-12-31). `public/sitemap.xml`도 빌드가 씀.
- 폰트: Google Fonts CDN은 IBM Plex Mono(디테일). 헤더와 로고의 Parkus Blackboard는 `public/fonts/`에서 직접 제공한다.

## 현재 대문 (2026-11-29 사용자 확정)

- 세 판(Projects 검정 / Essays 흰색 / Miscellany 회색) 모두 **평평함**: 그림자·턱·광택 없음. 번호 없음. SCROLL 안내 없음.
- 마우스 반응은 작게: 기울기 1.6°, 떠오름 4px, 눌림 5px (`js/main.js` 맨 위 TILT/LIFT/PRESS). 젤리 튕김 없음. hover = 무색 리퀴드 글래스(윗 테두리 하이라이트 + 커서 따라 테두리 빛).
- 스크롤 전: 판마다 큰 제목만. 스크롤 끝: **도형 + 세로선 + 큰 제목 세 개만**(판 안 목록 계획은 취소됨). 진행 표시(GRID/CELLS 글자)는 제거(사용자 요청).
- 타일 연출(`js/tiles.js`): **판마다 도형에 맞는 격자**, 칸 크기 고정(합쳐지며 커지는 단계 없음).
  Projects = 삼각형 격자(변 7px), Essays = 원형(극좌표) 격자(고리 5px), Miscellany = 사각 격자(4px).
  각 격자는 도형에 정렬돼 테두리가 격자선과 일치. 세로선은 세 격자를 관통하므로 자체 4px 블록으로 따로 그림.
  노이즈 색은 판 바탕색 쪽으로 40% 섞음(눈 피로 줄이기, `CONFIG.soften`).
- 렌더링: 픽셀→칸 지도(해석적으로 한 번 계산) + 매 프레임 칸 색만 갱신. 1440×900 기준 약 5만 칸, 프레임당 ~7ms, 첫 계산 ~0.3s.

## 보관된 스크롤 연출 (ARCHIVE-LANDING-20261129) 메모

`.runway`(600vh) 안의 sticky `.stage`, 진행도 p로 구동: 격자 등장(0.04–0.12) → 색 노이즈(0.12–0.34) → 2×2 다수결 병합 3회, 6→12→24→48px(0.40–0.70) → 벡터 도형 크로스페이드(0.78–0.88) → 최종: 청록 삼각형 / 파란 원 / 흰 정사각형 + 세 판을 세로로 관통하는 선 하나. 알고리즘은 block-spin식 majority-rule coarse-graining을 도형으로 수렴하게 조작(bias `[0, 0.8, 2.2, 4.5]`). 수치는 그 폴더의 `js/tiles.js` `CONFIG`.

## 작업 규칙

- 사용자가 명시한 결정(구성, 색인 체계, 디자인 의도)은 임의로 바꾸지 말고, 바꿔야 하면 먼저 물어볼 것.
- 빌드 체인(npm, 번들러) 도입은 사용자 동의 후에.
- 사용자의 글·개념 정의·경력을 지어내지 말 것. 비어 있으면 자리표시자로 두고 알릴 것.
