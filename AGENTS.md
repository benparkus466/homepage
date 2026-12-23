# Parkus 편집 규칙

## 최우선 규칙

- 본부중대(`/hq/`)는 대문·색인·위키·연락처·CV·아카이브를 관리한다. 실증은 `/1co/`, 이론은 `/2co/`, 문학은 `/3co/`에 둔다. 본부 대문은 `/hq/home/`에 두고 메뉴와 푸터의 Headquarters 링크로 연결한다. 사이트 첫 화면(`/hq/`)에는 Projects·Essays·Miscellany 세 판만 둔다. 중대별 규율은 `/hq/rules/`에 모으고 각 대문의 기존 `#rules` 링크는 해당 규율로 연결한다. 한국어판은 `/ko/` 아래 같은 경로를 쓴다.
- 글자는 헤더·제목·본문·정보의 네 단위로 편집한다. **헤더**와 로고의 영문 대문자는 [Parkus Blackboard](public/fonts/MANIFEST-parkus-blackboard.txt), **제목**은 Helvetica Bold, **본문**은 Helvetica Regular, **정보**는 고정폭 산세리프 IBM Plex Mono로 표시한다. 작품 제목은 넓은 화면에서 본문의 약 4.1743배이며 섹션 제목은 본문 크기의 굵은 글씨다. 날짜·캡션·태그는 정보에 속한다. 정보의 영문은 대문자고 `or`는 소문자다. HTML에는 일반 문자를 쓴다.
- **이름을 전부 대문자로 쓰지 않는다(금지).** 본문·제목·각주·인용 표기·메타데이터·대화 어디서나 `Parkus`로 쓴다. 예외는 사이트 로고와, 헤더·정보처럼 글자 단위 규칙이 영문 대문자를 요구하는 자리뿐이다. 헤더·정보에서도 HTML에는 `Parkus`로 쓰고 변환은 CSS가 한다. `build.py`의 `check_name`이 어긴 파일을 오류로 막는다. 편집기 열쇠 파일 이름(`PARKUS-HQ-Access.txt`, `PARKUS-HQ-1`)은 식별자라서 그대로 둔다.
- **공책 분류 표기를 공개 페이지에 쓰지 않는다(금지).** `[바] 지식 학습`, `[나] 철학`처럼 `src/notation.xml`에 정의한 유형 기호와 이름은 내부 분류다. 프로젝트, 에세이, 문학 작품, 대문, 색인, 인터랙티브 페이지 어디에도 표기하지 않는다. `src/notes/*.xml`의 `type` 속성에는 그대로 적되 화면에는 내보내지 않는다. 예외는 표기법을 설명하는 규칙 페이지와 `/examples/notation.html`뿐이다. `build.py`의 `check_type_marks`가 어긴 페이지를 오류로 막는다.
- 공통 규칙은 [영문 규칙 페이지](src/pages/hq/rules/index.html)와 [한국어 규칙 페이지](src/pages/ko/hq/rules/index.html)에서 공개한다. 중대별 규율은 이 공통 규칙 아래 적용한다.

## 공통 편집 세부사항

- 공책 분류 코드와 필기 기호는 [src/notation.xml](src/notation.xml)을 기준으로 사용한다. 새 글은 `src/notes/<작품 ID>.xml`에 쓰고, 해당 페이지에서 `<pv-note ref="<작품 ID>"></pv-note>`로 불러온다. 예제는 [src/notes/notation-example.xml](src/notes/notation-example.xml)에 있다.
- 날짜·그림 및 표 캡션·분류 태그에는 공통 디테일 서체인 고정폭 산세리프를 사용한다. [공통 CSS](public/css/style.css)의 Type units에서 `--mono`를 적용한다. 날짜는 `<time datetime="…">`, 캡션은 `<figcaption>` 또는 `<caption>`, 인라인 분류 태그는 `.notation-tag`로 표시한다.
- 사이트 분류와 공개 작품 ID는 [public/catalog.xml](public/catalog.xml)로 관리한다. 공책 분류 코드와 공개 작품의 카테고리는 독립적이다. 이미 공유한 문단·그림 ID는 유지한다.
- 본부중대 지정색은 검정(`--hq-black`), 상징 무늬는 8px 주기 사인파다. 본부 소속 페이지와 편집기는 검정 사인파, 각 중대 대문은 중대색 사인파를 배경에 불투명도 15%로 적용한다. 그림자는 HQ 사인파, 1중대 세모, 2중대 동그라미, 3중대 네모를 쓴다. 펼친 메뉴 링크에는 밑줄을 쓰지 않는다.
- Reserve the open figure frame with four hollow corner circles and a numbered caption for static illustrations in documents and paperwork. Keep interactive controls and their output together in `.demo-print > .demo-paper` using `public/css/demo-print.css`. Use an opaque sheet with a closed 3px ink outline, square corners and equal 24px outer and inner spacing (12px at 700px or below). Do not add figure corners, captions or an offset shadow.
- The waved screentone uses `public/images/hq-wave.svg` at 8 × 4 CSS pixels, tiled in phase from the top left at 15% opacity in the owning company's ink. The full-strength right and bottom shadow belongs only to the full page sheet. See the [waved screentone specification](src/partials/secondary-rules.html#waved-screentone).
- 1co Projects uses ProjectsGreen, 2co Essays uses TheoryBlue, and 3co Miscellany uses Miscbeige. Apply these identities to the company landing pages, HQ panels, interactive accents, and Welcome symbols. On the HQ front page, Projects and Essays use their company color for labels and screentones. Hover or keyboard focus fills those panels with the company color, uses contrasting label text, and switches the screentone to site ink. Miscbeige is a paper colour that is too light for lettering on the page background, so Miscellany uses MiscInk (`--misc-ink` #6F6440), the deep tone of Miscbeige, for its label and screentone at rest. Hover or keyboard focus fills the panel with Miscbeige, uses dark lettering, and switches the screentone to site ink.
- 밝은 테마 팔레트는 Miscbeige `#EDE8D0` (`--beige`), TheoryBlue `#0000CD` (`--blue`), ProjectsGreen `#2E6F40` (`--accent`), BackgroundWhite `#FAFAFA` (`--bg`), AlertRed `#E95000` (`--alert`)를 쓴다. 링크 기본 글자색은 `--link`로 본문색을 참조한다. 일반 본문 링크는 실선 밑줄, 개념 링크는 점선 밑줄로 표시한다.
- 공통 푸터의 모든 글자는 Helvetica를 우선 사용하고, 링크에는 밑줄을 표시하지 않는다. Projects 세모, Essays 동그라미, Miscellany 네모는 각각 초록, 파랑, 베이지로 표시한다. 세 도형의 외곽선과 마우스·키보드 선택 시 채워지는 동작을 유지한다.
- 《The Good and the World of Ideas》의 Proposition Browser는 원본 구성으로 유지한다. 창 제목줄의 흑백 4px 스크린톤, 두 칸 창, 명제 목차와 주소를 보존한다. 창 안의 흑백은 [propositions.css](public/css/propositions.css)에서 원본 전용 토큰을 사용한다. 위키에 있는 용어는 위키로 연결하고, 글자를 이론 중대색(`--essays-fill`)과 점선 밑줄로 표시한다(2026-12-22 사용자 결정).
- 상단 EN/한 전환은 [원본 스위치 컴포넌트](src/partials/language-switch.html)를 사용한다. 가운데 배치, 회색·검정 트랙, 움직이는 흰 손잡이와 마우스·키보드 전환을 보존한다. 좁은 화면에서도 스위치의 클릭 영역을 가리지 않는다.
- 공책 사진은 전체 프레임, 색상 프로필, 방향을 유지해 [public/archive/originals/](public/archive/originals/)에 둔다. 공개용 이미지는 촬영 위치와 개인 메타데이터를 제거한다. 규칙 페이지에는 XML 선언과 동작 예시를 담는다.
- 생성된 HTML과 `public/css/palette.css`는 소스에서 다시 생성한다. 편집을 마치면 `python build.py`와 `python build.py --check`를 실행한다. `public/archive/ARCHIVE-*`의 동결본은 편집 대상에서 제외한다.
