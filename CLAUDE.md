# PARKUS — 개인 사이트 (handoff)

**의존성 0개의 정적 사이트(static site)**. 빌드 도구 없음, 프레임워크 없음. 이 문서를 먼저 읽고 작업할 것.

목적: 인사담당자·기술 쪽 독자가 작업물을 빨리 파악하고, 모든 작품이 **이름·날짜·범위가 정해진 규격 단위**로 색인되어 인용·평론 대상이 되게 함.

## 사이트 구성 (2026-11-29 사용자 확정)

```
FRONT PAGE (front matter)  parkuslabs.com          → 인터랙티브 대문(3판) → 스크롤 끝나면 WELCOME
  PROJECTS
    Economics             (ID: PROJECTS-ECONOMICS-…)
      Research Proposals    (topic, ID에는 안 들어감)
    Applicative AI        (ID: PROJECTS-APPLIEDAI-…)
      VPMS                  (topic)
      Narrative             (topic) — the XVI Manifesto가 여기 교차 등재(→ Essays로 연결)
    Business Strategies   (ID: PROJECTS-STRATEGY-…)
  ESSAYS                  ("Essays & Ideas" 아님 — 사용자 결정으로 Essays 유지)
    Post-AGI World        (ID: ESSAYS-POSTAGI-…)   ← The XVI Manifesto 본 위치
    Philosophy            (ID: ESSAYS-PHILOSOPHY-…)
  MISCELLANY              (/letters/ 임프린트, 세리프 테마)
    Prose · Poems · Novels  (ID: MISC-PROSE / MISC-POEMS / MISC-NOVELS)
  WELCOME                 (대문 바로 아래 #welcome. 큰 제목 하나 + "For recruiters — read the CV ↓ and ▲ Projects" 한 줄.
                           'readme'는 사용자 비유일 뿐 — 사이트에 쓰지 말 것. philosophy 등 다른 독자용 줄은 사용자가 나중에 씀)
WIKI       /wiki/      개념 용어집 (예전 concepts.html → _redirects로 /wiki/ 301)
INDEX      /index/     모든 작품 트리 + 검색 + 카테고리 필터 ("find articles")
ARCHIVES   /archive/   사이트의 예전 버전들
CONTACT    /contact/
CV         /cv/        상단 바 맨 오른쪽 검은 버튼 (사용자 요청: 반드시 상단 바에)
```

상단 바 = `Index · Contact · [CV]` 세 개만 (사용자 결정: 전체 사이트맵을 넣으니 난잡함). Wiki·Archives는 푸터에.
(`data-menu` 드롭다운 코드는 catalog.js·CSS에 남아 있음 — 상단 바에 섹션을 다시 넣을 때 재사용 가능)

## 실행

```bash
python3 -m http.server 8000 --directory public   # 저장소 최상위에서 → http://localhost:8000
```
서버 필수(`catalog.xml`을 fetch로 읽음). 파일 더블클릭(file://)으로는 목록이 안 뜸.

## 저장소 구조 (GitHub = 유일한 원본)

```
public/          사이트 그 자체. 공개되는 건 이 폴더뿐 (아래 '파일 구조'의 경로는 전부 public/ 기준)
wrangler.jsonc   Cloudflare 설정: public/만 배포, 없는 주소 → 404.html
CLAUDE.md  README.md  design-source/  docs/   내부용, 배포 안 됨
```

## 색인 체계 (사용자가 정함 — 바꾸지 말 것)

```
ID = [최상위 카테고리]-[하위 카테고리]-YYYYMMDD      예) ESSAYS-POSTAGI-20261129
```

- 3단 구조에서 ID의 '하위' 자리는 **중간 단계**(Economics / Applicative AI / Business Strategies …). 그 아래 topic(VPMS, Narrative, Research Proposals)은 메뉴·Index에만 표시(사용자 결정).
- 코드는 `catalog.xml`의 `<category code>` / `<sub code>`에 선언(대문자·숫자만, 하이픈 금지). 코드 이름(APPLIEDAI, STRATEGY, POSTAGI …)은 Claude가 고른 것 — 바꿔도 됨(바꾸면 해당 ID·파일 이름도 같이).
- 날짜 = 작품의 날짜. The XVI Manifesto는 등록일(20261129)을 임시로 씀 → 실제 발행일로 바꿀 것.
- **ID = 파일 이름**(`w/<ID>.html`). 발행(issued) 후에는 ID를 바꾸지 말 것(링크·인용이 깨짐).

## catalog.xml (유사 XML 문법)

사이트의 유일한 색인. 메뉴, Index, 스펙 시트, 인용문, 개념 링크가 전부 여기서 나옴(`js/catalog.js`가 브라우저에서 DOMParser로 읽음). 문법 설명은 파일 맨 위 주석. 요약:

```xml
<category code="PROJECTS" title="Projects" shelf="work">     <!-- shelf: work(/w/) | letters(/letters/w/) | archive(/archive/) -->
  <sub code="APPLIEDAI" title="Applicative AI">              <!-- ID 단계. sub에 shelf를 주면 카테고리 값을 덮어씀 -->
    <topic code="NARRATIVE" title="Narrative"/>              <!-- 3단계: 메뉴·Index에만 -->
  </sub>
</category>
<work id="ESSAYS-POSTAGI-20261129" status="planned" [version] [topic="…"]>   <!-- status: planned|draft|issued|revised|archived -->
  <title/> <kind/> <scope/> <note/>
  <listed in="PROJECTS.APPLIEDAI.NARRATIVE"/>                <!-- 다른 자리에도 교차 등재 (원래 페이지로 연결) -->
  <uses ref="semiotic-density"/>
</work>
<concept id="semiotic-density">
  <term lang="en">Semiotic density</term> <term lang="ko">기호 밀도</term> <gloss/>
</concept>
```

페이지 안에서 쓰는 태그·속성(`js/catalog.js`가 렌더링):

| 태그 | 하는 일 |
|---|---|
| `<pv-term ref="semiotic-density">기호 밀도</pv-term>` | 위키백과식 파란 개념 링크. 마우스 올리거나 Tab → 정의 카드, 클릭 → `wiki/#id`. catalog에 없는 ref는 회색 점선 |
| `<pv-work id="…"></pv-work>` | 작품 스펙 시트: ID(복사), 제목, 위치(카테고리›하위›topic), 종류, 날짜, 버전, 상태, 범위, 교차 등재, 개념, **인용문(복사)** |
| `data-menu="PROJECTS"` | 상단 바 드롭다운 |
| `data-tree` (+`data-shelf`, `data-search`, `data-filters`) | Index 트리. URL `#PROJECTS`, `#PROJECTS.APPLIEDAI`, `#PROJECTS.APPLIEDAI.NARRATIVE`로 해당 위치에 이동·필터 |
| `data-concepts` | Wiki |

사용 예시는 `examples/markup.html`(noindex).

## 새 작품 추가법

1. `catalog.xml`에 `<work>` 추가(필요하면 `<sub>`/`<topic>` 선언). 다른 자리에도 보이게 하려면 `<listed in="…"/>`.
2. 같은 shelf의 작품 페이지를 복사: main은 `w/<ID>.html`(예: `w/ESSAYS-POSTAGI-20261129.html`), Miscellany는 `letters/w/<ID>.html`(`../../` 경로, `class="letters"`). `<title>`과 `<pv-work id>`·대체 텍스트만 바꾸고 `.work__body`에 본문 작성.
3. 본문의 개념은 `<pv-term ref>`로 감싸고, 새 개념이면 `<concept>` 추가. 작품의 `<uses>`에도 넣으면 Wiki에 "Appears in"으로 역링크됨.
4. 커밋 → GitHub push(아래 '배포').

## 파일 구조

```
index.html              첫 화면 = 인터랙티브 대문(3판) → Welcome(#welcome). 판 링크: Projects → index/#PROJECTS,
                        Essays → index/#ESSAYS, Miscellany → letters/
index/index.html        INDEX: 검색 + 카테고리 칩 + 트리(카테고리›하위›topic)
wiki/index.html         WIKI: 개념 용어집
archive/index.html      ARCHIVES: 보관본 목록
contact/index.html      CONTACT (자리표시자)
cv/index.html           CV 페이지: cv/cv.pdf 다운로드 링크
cv/cv.pdf               ← 아직 없음. 사용자의 CV PDF를 이 이름으로 넣을 것 (Welcome·CV 페이지가 여기로 연결)
letters/index.html      MISCELLANY 임프린트(세리프 Newsreader, 종이색 배경)
letters/w/<ID>.html     Miscellany 작품 페이지 (현재 없음)
w/<ID>.html             main 작품 페이지 (현재 ESSAYS-POSTAGI-20261129 하나, planned)
archive/ARCHIVE-LANDING-20261029/   parkuslabs.com에 있던 PARKUS LABS 카드 페이지 — 동결
archive/ARCHIVE-LANDING-20261128/   원본 2패널 첫 화면(Essays/Technologies, 디자인 handoff, 미공개) — 동결, 자체 CSS/JS
archive/ARCHIVE-LANDING-20261129/   3패널 세로 첫 화면(처음 공개된 버전) — 동결, 자체 CSS/JS
404.html                없는 주소용. 어느 깊이에서도 뜨므로 절대경로(/css/...) 사용
css/style.css           공용 스타일. body.letters = Miscellany 테마, body.home = 대문
js/catalog.js           catalog.xml 읽기 + 메뉴·Index·스펙 시트·Wiki 렌더링 + 개념 hover 카드 + 복사 버튼 + 헤더 높이(--header-h)
js/tiles.js, js/main.js 대문 타일 엔진·판 반응 (아래 '현재 대문')
_headers                Cloudflare 보안 헤더(외부에 노출 안 됨)
_redirects              /concepts.html → /wiki/
favicon.svg
examples/markup.html    태그 사용 예시(noindex)
(저장소 최상위) design-source/Main.dc.html   원본 Claude Design 파일. 수정 금지, 배포 안 함
(저장소 최상위) docs/                   원본 스크롤 연출 미리보기 이미지. 배포 안 함
```

페이지들의 상단 바·푸터는 같은 마크업을 복사해 둔 것. 메뉴 항목을 바꾸려면 모든 HTML의 `<header class="top">`을 같이 고칠 것.

보관본(`archive/ARCHIVE-…/`)은 **수정 금지**. 공개 당시 그대로 동결한 것이고, 왼쪽 아래 "ALL VERSIONS" 배지만 추가함. 보관본 안의 메뉴 링크는 당시 주소라 지금은 404로 감(보관본의 성격상 의도된 것).

## 디자인 의도 (사용자가 정한 것 — 바꾸지 말 것)

- **개념 링크는 파란색**(`#0000FF`), 위키백과처럼 평소 밑줄 없음 + hover 밑줄 + 정의 카드.
- **색**: palantir.com처럼 흑백 기본 + 포인트 두 색. `#0000FF`(Essays 쪽, 개념 링크), `#088F8F`(Projects 쪽). 카테고리 색: PROJECTS 청록, ESSAYS 파랑, MISC 검정, ARCHIVE 회색(`#a1a1a6`).
- 말랑한 플라스틱 질감은 필터 칩·복사 버튼에만. 대문 판은 평평함(아래 '현재 대문').
- 범위 기본값은 한국이 아니라 **글로벌** — 카피는 영어. 개념은 en/ko 두 표기.
- 섹션 이름: Projects / Essays / Miscellany (Miscellany 확정, "Others" 아님. "Essays & Ideas" 아님).
- CV는 상단 바에 반드시 있음.

## 배포 (GitHub → Cloudflare Workers 자동 배포)

- GitHub 저장소: `benparkus466/homepage`. 이 폴더가 그 로컬 사본(git 연결됨). 커밋 → `git push origin main` → Cloudflare가 1분 안에 자동 배포.
- 사용자 확정 전에는 push하지 말 것: 로컬 데모(`localhost:8000`)로 보여주고 "deploy" 확인 후 push.
- Cloudflare Worker `homepage1`이 이 저장소 + `parkuslabs.com`에 연결됨. `wrangler.jsonc`의 `name`도 `homepage1`.
- 예전 Worker `homepage`(빌드 실패), `tiny-forest-7e1c`(테스트), `green-king-f42e`(예전 PARKUS LABS 카드 — `archive/ARCHIVE-LANDING-20261029/`로 보관)는 지워도 됨.
- 도메인: Worker → Settings → Domains & Routes → Custom domain.

## 알려진 한계 / TODO

- [ ] 작품은 The XVI Manifesto 하나(planned, scope 미정). 나머지 분류는 비어 있음("No entries yet.").
- [ ] **CV PDF 없음** → `public/cv/cv.pdf`가 생길 때까지 CV 다운로드 링크는 404. Contact 자리표시자. 개념은 `semiotic-density` 하나, 정의 미작성.
- [ ] 목록·스펙 시트·드롭다운은 JS로 그림. JS가 꺼지면 상단 바의 기본 링크만 남음. 검색엔진 대응이 중요해지면 catalog.xml → HTML 정적 생성 단계 고려(빌드 도입 = 사용자 동의 필요).
- [ ] 폰트는 Google Fonts CDN(Space Grotesk, Inter, IBM Plex Mono, Newsreader). 셀프호스팅 여부 미정.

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
