# PARKUS — 개인 사이트 (handoff)

**의존성 0개의 정적 사이트(static site)**. 빌드 도구 없음, 프레임워크 없음. 이 문서를 먼저 읽고 작업할 것.

2026-11-29 개편: **첫 화면 = 인터랙티브 대문**(처음 구상한 스크롤 연출), 끝까지 내리면 **작품 카탈로그(catalogue of works)**가 나옴(사용자 결정). 공개 당시 대문은 `/archive/`에도 동결 보관. 목적: 인사담당자·기술 쪽 독자가 한 화면에서 작업물을 파악하고, 문학·미학 글은 따로 떨어진 임프린트(`/letters/`)로 분리. 모든 작품은 **이름·날짜·범위가 정해진 규격 단위**로 색인되어 인용·평론 대상이 됨.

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
ID = [최상위 카테고리]-[하위 카테고리]-YYYYMMDD      예) PROJECTS-VPMS-20261129
```

- 카테고리·하위 카테고리 **코드**는 `catalog.xml`의 `<category code>` / `<sub code>`에 선언(대문자·숫자만, 하이픈 금지). 현재 코드는 Claude가 고른 초안: PROJECTS(VPMS, NARRATIVE, ECONOMICS) · ESSAYS(PHILOSOPHY, AESTHETICS) · MISC(PROSE, MUSIC, NOVEL) · ARCHIVE(LANDING).
- 날짜 = 작품의 날짜. 지금 `planned` 항목들은 등록일(20261129)을 임시로 씀 → 실제 발행일로 바꿀 것.
- **ID = 파일 이름**(`w/<ID>.html`). 발행(issued) 후에는 ID를 바꾸지 말 것(링크·인용이 깨짐).

## catalog.xml (유사 XML 문법)

사이트의 유일한 색인. 목록, 스펙 시트, 인용문, 개념 링크가 전부 여기서 나옴(`js/catalog.js`가 브라우저에서 DOMParser로 읽음). 문법 설명은 파일 맨 위 주석에 있음. 요약:

```xml
<category code="PROJECTS" title="Projects" shelf="work">     <!-- shelf: work(/) | letters(/letters/) | archive(/archive/) -->
  <sub code="VPMS" title="VPMS Project"/>                     <!-- sub에 shelf를 주면 카테고리 값을 덮어씀 -->
</category>
<work id="PROJECTS-VPMS-20261129" status="planned" version="0.1">   <!-- status: planned|draft|issued|revised|archived -->
  <title/> <kind/> <scope/> <note/> <uses ref="semiotic-density"/>
</work>
<concept id="semiotic-density">
  <term lang="en">Semiotic density</term> <term lang="ko">기호 밀도</term> <gloss/>
</concept>
```

페이지 안에서 쓰는 태그(`js/catalog.js`가 렌더링):

| 태그 | 하는 일 |
|---|---|
| `<pv-term ref="semiotic-density">기호 밀도</pv-term>` | 위키백과식 파란 개념 링크. 마우스 올리거나 Tab → 정의 카드, 클릭 → `concepts.html#id`. catalog에 없는 ref는 회색 점선(아직 정의 안 됨 표시) |
| `<pv-work id="…"></pv-work>` | 작품 스펙 시트: ID(복사 버튼), 제목, 카테고리, 종류, 날짜, 버전, 상태, 범위(scope), 개념, **인용문(Cite as, 복사 버튼)** |
| `data-catalog="work\|letters\|archive"` (+`data-filters`) | 해당 shelf 작품 목록(카테고리별 묶음, 필터 칩) |
| `data-concepts` | 용어집 |

사용 예시는 `examples/markup.html`(배포 안 함).

## 새 작품 추가법

1. `catalog.xml`에 `<work>` 추가(필요하면 `<sub>` 코드도 선언).
2. 같은 shelf의 작품 페이지 하나를 복사: main은 `w/<ID>.html`, letters는 `letters/w/<ID>.html`. `<title>`과 `<pv-work id>`·대체 텍스트만 바꾸고 `.work__body`에 본문 작성.
3. 본문에 개념이 나오면 `<pv-term ref>`로 감싸고, 새 개념이면 `catalog.xml`에 `<concept>` 추가. 작품의 `<uses>`에도 넣으면 용어집에 "Appears in"으로 역링크됨.
4. GitHub에 올림(아래 '배포').

## 파일 구조

```
index.html              첫 화면 = 인터랙티브 대문(3패널 세로 + 스크롤 타일 연출) → 끝까지 스크롤하면 작품 카탈로그(#catalogue) + Contact.
                        패널: Projects → #c-PROJECTS, Essays → #c-ESSAYS (카탈로그로 이동 + 필터), Miscellany → letters/
js/tiles.js, js/main.js 대문 타일 엔진·패널 반응 (아래 '현재 대문' 참고. 보관본의 코드와는 이제 다름)
concepts.html           용어집
catalog.xml             색인(위 참고). 공개 파일 — 외부에서도 기계가 읽을 수 있음
w/<ID>.html             main 작품 페이지(현재 전부 planned 자리표시자)
letters/index.html      Letters 임프린트 첫 화면(세리프 Newsreader, 종이색 배경, 메인 메뉴엔 없음 — 푸터 링크 하나)
letters/w/<ID>.html     Letters 작품 페이지
archive/index.html      보관본 목록
archive/ARCHIVE-LANDING-20261029/   parkuslabs.com에 있던 PARKUS LABS 카드 페이지 — 동결
archive/ARCHIVE-LANDING-20261128/   원본 2패널 첫 화면(Essays/Technologies, 디자인 handoff, 미공개) — 동결, 자체 CSS/JS
archive/ARCHIVE-LANDING-20261129/   3패널 세로 첫 화면(처음 공개된 버전) — 동결, 자체 CSS/JS
404.html                없는 주소용. 어느 깊이에서도 뜨므로 절대경로(/css/...) 사용
css/style.css           카탈로그 사이트 공용 스타일. body.letters = Letters 테마
js/catalog.js           catalog.xml 읽기 + 위 태그 렌더링 + 개념 hover 카드 + 복사 버튼
_headers                Cloudflare 보안 헤더(외부에 노출 안 됨)
favicon.svg
examples/markup.html    태그 사용 예시(noindex, 배포는 됨)
(저장소 최상위) design-source/Main.dc.html   원본 Claude Design 파일. 수정 금지, 배포 안 함
(저장소 최상위) docs/                   원본 스크롤 연출 미리보기 이미지. 배포 안 함
```

보관본(`archive/ARCHIVE-…/`)은 **수정 금지**. 공개 당시 그대로 동결한 것이고, 왼쪽 아래 "ALL VERSIONS" 배지만 추가함. 보관본 안의 메뉴 링크는 당시 주소라 지금은 404로 감(보관본의 성격상 의도된 것).

## 디자인 의도 (사용자가 정한 것 — 바꾸지 말 것)

- **분리**: 문학 작품(Literary Prose, Music Critiques, Serialized Novel)과 Aesthetics 에세이는 `/letters/` 임프린트로. 메인 메뉴에서 빠지고 메인 푸터에 링크 하나만. 나중에 별도 도메인으로 옮길 때는 `_redirects`에 `/letters/* https://<새 도메인>/letters/:splat 301` 한 줄(그때 catalog.js·css·catalog.xml도 같이 복사).
- **개념 링크는 파란색**(`#0000FF`), 위키백과처럼 평소 밑줄 없음 + hover 밑줄 + 정의 카드.
- **색**: palantir.com처럼 흑백 기본 + 포인트 두 색. `#0000FF`(Essays 쪽, 개념 링크), `#088F8F`(Projects 쪽). 카테고리 색: PROJECTS 청록, ESSAYS 파랑, MISC 검정, ARCHIVE 회색(`#a1a1a6`).
- **Fall Guys식 말랑한 플라스틱 질감**은 이제 필터 칩·복사 버튼·hover 카드에만 남김(아래 턱 그림자 + 누르면 꾹). 보관본 첫 화면에는 원래대로 전부 있음.
- 범위 기본값은 한국이 아니라 **글로벌** — 카피는 영어. 개념은 en/ko 두 표기.
- 섹션 이름 Miscellany 확정("Others" 아님).

## 배포 (GitHub → Cloudflare Workers 자동 배포)

- 사용자 PC에 git 없음(2026-11-29) → GitHub 웹에서 Add file → Upload files로 올림. 파일을 고친 뒤엔 바뀐 파일만 같은 경로에 다시 올리면 됨.
- GitHub 저장소: `benparkus466/homepage`. 파일은 저장소 **최상위**에 있어야 함(`wrangler.jsonc`가 최상위에 보여야 Cloudflare가 찾음).
- Cloudflare Worker `homepage`가 이 저장소에 연결됨 → GitHub에 올릴 때마다 자동 배포. Worker 이름은 `wrangler.jsonc`의 `name`(`homepage`)과 같아야 함.
- 도메인 `parkuslabs.com`은 원래 Worker `green-king-f42e`(PARKUS LABS 카드 한 장)에 붙어 있었음 → 그 페이지는 `archive/ARCHIVE-LANDING-20261029/`로 보관(날짜는 대략, 정확한 날짜는 green-king의 Deployments 기록 참고). `tiny-forest-7e1c`는 테스트 업로드용.
- 도메인 연결: Worker → Settings → Domains & Routes → Add → Custom domain. 도메인이 Cloudflare DNS에 올라가 있어야 함(아니면 먼저 Cloudflare에 사이트 추가 + 네임서버 변경).

## 알려진 한계 / TODO

- [ ] 작품 8개 전부 `planned`(본문 없음, scope "to be defined"). 개념은 `semiotic-density` 하나, 정의 미작성. Contact 미정.
- [ ] 카테고리·하위 카테고리 코드는 초안 — 사용자 확인 필요.
- [ ] 목록·스펙 시트는 JS로 그림. JS가 꺼지면 작품 페이지엔 ID와 제목만(정적 대체 텍스트), 카탈로그 목록은 비어 보임. 검색엔진 대응이 중요해지면 catalog.xml → HTML 정적 생성 단계 고려(빌드 도입 = 사용자 동의 필요).
- [ ] Letters를 별도 도메인으로 옮길 시점·이름 미정. 임프린트 이름 "Letters"는 임시.
- [ ] 폰트는 Google Fonts CDN(Space Grotesk, Inter, IBM Plex Mono, Newsreader). 셀프호스팅 여부 미정.

## 현재 대문 (2026-11-29 사용자 확정)

- 세 판(Projects 검정 / Essays 흰색 / Miscellany 회색) 모두 **평평함**: 그림자·턱·광택 없음. 01/02/03 번호 없음. SCROLL 안내 없음.
- 마우스 반응은 작게: 기울기 1.6°, 떠오름 4px, 눌림 5px (`js/main.js` 맨 위 TILT/LIFT/PRESS). 젤리 튕김 없음. hover = 무색 리퀴드 글래스(윗 테두리 하이라이트 + 커서 따라 테두리 빛).
- 스크롤 전: 판마다 큰 제목만. 스크롤 끝: **도형 + 세로선 + 큰 제목 세 개만** (판 안 목록 계획은 취소됨).
- 타일 연출(`js/tiles.js`): **판마다 도형에 맞는 격자**, 칸 크기 고정(합쳐지며 커지는 단계 없음).
  Projects = 삼각형 격자(변 7px), Essays = 원형(극좌표) 격자(고리 5px), Miscellany = 사각 격자(4px).
  각 격자는 도형에 정렬돼 테두리가 격자선과 일치. 세로선은 세 격자를 관통하므로 자체 4px 블록으로 따로 그림.
  노이즈 색은 판 바탕색 쪽으로 40% 섞음(눈 피로 줄이기, `CONFIG.soften`).
- 렌더링: 픽셀→칸 지도(해석적으로 한 번 계산) + 매 프레임 칸 색만 갱신. 1440×900 기준 약 5만 칸, 프레임당 ~7ms, 첫 계산 ~0.3s.

## 보관된 스크롤 연출 (ARCHIVE-LANDING-20261129) 메모

`.runway`(600vh) 안의 sticky `.stage`, 진행도 p로 구동: 격자 등장(0.04–0.12) → 색 노이즈(0.12–0.34) → 2×2 다수결 병합 3회, 6→12→24→48px(0.40–0.70) → 벡터 도형 크로스페이드(0.78–0.88) → 최종: 청록 삼각형 / 파란 원 / 흰 정사각형 + 세 판을 세로로 관통하는 선 하나. 알고리즘은 block-spin식 majority-rule coarse-graining을 도형으로 수렴하게 조작(bias `[0, 0.8, 2.2, 4.5]`). 수치는 그 폴더의 `js/tiles.js` `CONFIG`.

## 작업 규칙

- 사용자가 명시한 결정(색인 체계, 디자인 의도)은 임의로 바꾸지 말고, 바꿔야 하면 먼저 물어볼 것.
- 빌드 체인(npm, 번들러) 도입은 사용자 동의 후에.
- 사용자의 글·개념 정의를 지어내지 말 것. 비어 있으면 자리표시자로 두고 알릴 것.
