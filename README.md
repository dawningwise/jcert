# 정보처리기사 노트 (jcert)

정보처리기사 필기·실기 대비용 모바일 웹. 빌드 없이 HTML/CSS/JS + JSON 데이터만으로 동작한다.
주소: https://dawningwise.github.io/jcert/

- 학습: 과목 → 주요항목(출제기준) → 단원. 단원마다 **마인드맵**(개요) → 개념 카드(자세히) → 확인문제
- 모의고사: 과목별·전 과목. 과목마다 점수(100점 환산), 과락(40점 미만), 평균 60점 이상 합격 판정
- 오답노트: 마지막에 틀린 문제를 모아 다시 풀기 (기록은 기기의 localStorage에만 저장)
- 실기: 유형 묶음(코드 결과 쓰기 / SQL·DB / 용어·계산) → 단원. 쓰기·여러 칸·보기 골라 쓰기·직접 채점 문제, 실기 모의고사(필답형 20문항 150분, 칸마다 부분 점수, 60점 합격)
- 출제기준: 필기 2027.1.1~2029.12.31 기준 (4과목 80문항, 2시간). 실기는 2026 기준(정보처리실무 12개 주요항목, 2027년에도 같다고 알려짐). 원본은 `research/`(비공개)

## 실행

```bash
cd 저장소폴더
python3 -m http.server 8000      # 브라우저에서 http://localhost:8000
python3 tools/check_data.py       # 데이터 검사
python3 tools/check_prac.py data/units/prac/*.json   # 실기 단원 형식 + 코드 실행 결과 재확인 (gcc·javac·python3 필요)
```

`index.html`을 파일로 직접 열면 JSON을 불러오지 못한다. 반드시 웹 서버로 연다.

## 구조

```
index.html  style.css  app.js  manifest.json  sw.js
data/
  catalog.json             시험 정보, 일정, 과목(출제기준 주요항목·세부항목·세세항목), 단원 목록, 용어 사전 목록
  units/{과목}/{이름}.json   개념 카드 + 마인드맵 + 문제
  terms/{과목}.json         용어 사전 (본문 속 용어에 자동 링크)
  figs/{이름}.svg           그림 (직접 그린 SVG)
tools/check_data.py        데이터 검사
tools/make_catalog.py      출제기준(과목·주요항목)을 catalog.json에 다시 씀 (출제기준이 바뀔 때만)
tools/preview_figs.py      그림 미리보기 PNG (macOS)
tools/make_icons.py        홈 화면 아이콘
```

과목 id: `dev` 소프트웨어 개발, `db` 데이터베이스 구축, `lang` 프로그래밍 언어 활용, `mgmt` 정보시스템 구축관리.

## 콘텐츠 원칙

- **직접 쓴다.** 시중 교재·강의·기출 해설 문장을 옮기지 않는다. 문제도 기출 유형을 참고해 새로 만든다(기출 문제를 그대로 옮기지 않음).
- 사실은 정확하게. 표준 용어(KS, ISO, 큐넷 출제기준 표기)를 쓰고, 시험에서 갈리는 구분(예: 2NF는 부분 함수 종속 제거)은 정확히 적는다.
- 말투: 간결한 정리체("~이다", "~한다"). 성인 수험생이 휴대폰으로 짧게 읽는 노트.
- 영어 약어는 처음 나올 때 풀어 쓴다: `DDL(Data Definition Language, 데이터 정의어)`.

## 단원 추가

1. `data/units/{과목}/{이름}.json` 작성
2. `catalog.json`의 `units`에 추가:
   `{"id": "db-normalization", "subject": "db", "major": 3, "title": "정규화와 이상 현상", "file": "data/units/db/normalization.json", "covers": ["데이터베이스 정규화"]}`
   - `major`: 그 과목 주요항목 번호(1부터). 학습 화면에서 주요항목별로 묶인다.
   - `covers`: 이 단원이 다루는 세세항목. catalog의 `subjects.{과목}.majors[].items[].topics` 글자와 똑같이 쓴다.
     학습 화면에서 아직 단원이 없는 세세항목은 "준비 중"으로 보인다.
3. `python3 tools/check_data.py`

단원 id는 영문 소문자·숫자·하이픈만 (`{과목}-{이름}`). 주소(`#unit-…`)에 그대로 쓰인다.

### 단원 파일 형식

```json
{ "id": "db-normalization",
  "summary": "단원 요약 1~3문장. **강조** 가능",
  "cards": [ 카드, ... ],
  "questions": [ 문제, ... ] }
```

카드:
```json
{ "title": "제2정규형(2NF)",
  "map": { "label": "2NF", "leaves": ["**부분 함수 종속** 제거", "기본키 전체에 완전 종속"] },
  "body": ["문단", "..."],
  "formula": ["핵심 한 줄 (공식·외울 순서)"],
  "table": {"head": ["구분", "내용"], "rows": [["1NF", "원자값"]]},
  "code": {"lang": "sql", "src": "SELECT 이름\nFROM 학생\nWHERE 학년 = 3;"},
  "after": ["표·코드 아래 문단"],
  "figure": "db-er-notation",
  "kind": "warn" }
```
- `map`: 마인드맵의 가지(label, 짧게)와 잎(leaves, 시험에 나오는 핵심만 2~4개).
- `**글자**`는 형광펜 강조, `\n`은 줄바꿈. HTML은 쓰지 않는다(화면에서 글자로 보임).
- `formula`, `table`, `code`, `after`, `figure`, `kind`는 필요할 때만. `code`는 하나 또는 배열.
  `lang`은 `sql`, `c`, `java`, `python`, `text` 중 하나(화면에 언어 이름으로 표시).
- `kind: "warn"`은 "자주 틀리는 부분" 카드.

문제 (필기는 4지선다라 객관식이 기본):
- 객관식 `{"id":"q1","type":"choice","q":"…","choices":["…","…","…","…"],"answer":3,"explain":"…"}`
  (보기 4개, 정답은 1부터 세는 번호). 보기는 풀 때마다 섞이므로 지문·풀이에서 ①~④로 보기를 가리키지 않는다.
  "옳지 않은 것은?"처럼 부정형이면 지문에 그대로 쓴다. 보기 순서가 의미 있으면(예: 단계 순서) `"fixedOrder": true`.
- OX `{"type":"ox","q":"…","answer":"O"}`
- 단답 `{"type":"short","q":"…","answer":["후보키","candidate key"]}` (정답 여러 개 허용, 띄어쓰기·대소문자 무시)
- 문제에 `"code": {"lang":"sql","src":"…"}`(지문 아래 코드), `"table": {"head":[],"rows":[[]]}`(지문 아래 표) 사용 가능.
- `explain`(풀이)은 필수. 정답 이유와 함께 오답 보기가 왜 틀렸는지도 짧게.
- 문제 id는 단원 안에서 바꾸지 않는다. 오답 기록이 `단원id:문제id`로 저장된다.

## 실기 단원

`data/units/prac/{이름}.json`, 단원 id는 `prac-{이름}`. catalog의 `units`에 넣는다:
`{"id": "prac-c-basic", "subject": "prac", "major": 1, "title": "…", "file": "data/units/prac/c-basic.json", "areas": [10], "related": ["lang-c-language"]}`
- `major`: `practical.groups`의 유형 묶음 번호(1 코드, 2 SQL·DB, 3 용어·계산). 실기 모의고사는 묶음마다 `groups[].mock`개씩 뽑는다.
- `areas`: 실기 출제기준 주요항목 번호(`practical.majors`, 1~12). `related`: 개념을 설명하는 필기 단원 id.
- 카드는 필기와 같은 형식이고, 개념 설명보다 "실기에서 어떻게 묻고 무엇을 쓰는지"에 집중한다.

실기 문제 (객관식·OX 대신):
- 쓰기 `{"type":"write","q":"…","answer":["싱글톤","Singleton"]}`: 인정할 표기를 모두 넣는다. 띄어쓰기·대소문자·괄호·하이픈·점·쉼표는 무시하고 비교.
  `numeric: true`면 숫자만 비교("12개"도 정답).
- 실행 결과 `"output": true`: 여러 줄 입력, 줄 단위 비교(줄 안의 연속 공백·빈 줄 무시). answer는 실제 실행 결과(`\n`으로 줄바꿈).
  코드는 반드시 실행해서 확인한다: `tools/check_prac.py`가 다시 실행해 비교한다.
- 여러 칸 `"blanks":[{"label":"①","answer":[…]}, …]`(2~5칸, `answer` 대신). 칸마다 채점해 부분 점수.
- 보기에서 골라 쓰기: write에 `"pool":[…]`. 보기를 누르면 칸에 들어간다. 정답은 pool 글자 그대로 들어 있어야 한다.
- 직접 채점 `{"type":"self","q":"…","answer":{"lang":"sql","src":"…"},"points":["채점 포인트"]}`: 써 본 뒤 모범 답안과 비교해 맞음/틀림을 고른다.
- 표가 여러 개면 `"table": [{"caption":"[학생]","head":…,"rows":…}, …]` (caption은 표 위에 이름으로 보임).
- 코드 빈칸(칸 번호가 코드 안에 있는 칸)은 공백만 무시하고 글자 그대로 비교한다(SQL만 대소문자 무시).
- write 문제를 틀리면 "표기만 다르고 맞게 썼어요"로 맞음 처리할 수 있다.

## 용어 사전

`data/terms/{과목}.json`의 `terms`에 넣는다. 새 파일이면 `catalog.json`의 `glossaries`에도 등록한다.

```json
{ "id": "candidate-key", "term": "후보키", "aka": ["Candidate Key"], "en": "Candidate Key",
  "def": "뜻 1~2문장", "ex": "예시(선택)",
  "units": ["db-relational-model"], "see": ["primary-key"], "figure": "그림이름(선택)" }
```
- 화면은 `units`에 적은 단원의 요약·카드(본문·공식·표)·풀이에서 `term`/`aka` 글자를 찾아 카드마다 처음 한 번 링크한다.
  문제 지문·보기에는 걸지 않는다(답이 드러날 수 있어서).
- 긴 표기부터 찾으므로 '슈퍼키'와 '키'처럼 겹쳐도 되지만, 한 글자 용어나 다른 낱말 안에 섞이는 말은 넣지 않는다.
- `en`은 영어 원어(화면에 표시). 약어는 `aka`에 넣으면 본문의 약어에도 링크가 걸린다(예: `"aka": ["DDL"]`).
- 한자어 용어에는 한자 풀이를 붙인다(용어 창의 한자 칸과 목록에 보임):
  `"hanja": "基本키", "chars": [["基","터 기"],["本","근본 본"]], "gloss": "글자로 푼 뜻 1~2문장"`.
  hanja는 term과 글자 수가 같고 한자가 아닌 부분은 term 그대로. 훈음은 한국어문회 대표 훈음, 같은 한자·같은 음은 사전 전체에서 같은 훈음.
  정자(번체)만 쓰고 호환용 한자(U+F900~FAFF)는 쓰지 않는다. 검사기가 글자 수·음·훈음 일관성을 확인한다.
- 검사기가 본문에 안 나오는 용어, 겹치는 표기, 없는 단원·그림을 잡아 준다.

### 실기 용어 사전 (`data/terms/prac.json`)

실기 단원 본문에 링크를 건다. 항목은 두 가지다.
- 새 용어: 필기 사전과 같은 꼴, `units`에는 실기 단원 id(예: `prac-db-theory`).
- 필기 용어 빌리기: `{"from": "db", "id": "normalization", "units": ["prac-db-theory"]}`. 뜻·한자 풀이는 필기 사전 것을 쓰고, 누르면 그 과목 사전 창이 열린다.
  - `"also": ["HAVING"]`: 실기 본문에서만 쓰는 다른 표기도 링크.
  - `"skip": ["MAC"]`: 그 단원에서 뜻이 여럿인 약어는 걸지 않음(원래 용어의 aka 가운데서).
- 같은 표기는 단원 안에서만 하나의 용어를 가리키면 된다(Java 단원의 '상속'과 Python 단원의 '상속'이 다른 용어여도 됨).
- 빌릴 때는 본문에서 **같은 뜻**으로 쓰였는지 본다(배열 '인덱스' ≠ DB 인덱스, SQL CASE ≠ CASE 도구).

## 그림 추가

1. `data/figs/{과목}-{이름}.svg` 작성
   - `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 W H" role="img" aria-label="설명">`으로 시작 (W는 320~440)
   - 색은 `style.css`의 `.fig` 클래스만 쓴다: 글자 `.tb .tl .mut .tp .tr`, 선 `line .ln .thin .dash .grid .s-pen .s-red`,
     면 `.f0`~`.f4`, 채움 `.k-pen .k-red .k-ink .k-sub`. 그래야 밝은/어두운 화면 모두 읽힌다.
   - 스크립트, 외부 링크, `<image>`는 쓰지 않는다. 교재·기출 그림을 베끼지 않고 직접 그린다.
2. 카드에 `"figure": "이름"`, 문제에 `"figure"`(문제 아래) 또는 `"explainFigure"`(풀이 아래).
3. `~/.venvs/codex-tools/bin/python tools/preview_figs.py /tmp/prev db-` 로 밝은/어두운 미리보기를 보고 겹침·잘림을 고친다.

## 시험 일정

`catalog.json`의 `schedule`에 회차를 넣는다. `from`/`to`는 CBT 시험 기간(`"2027-02-12"` 형식).
큐넷 공고로 확인했으면 `verified: true`. 화면의 D-day는 사용자가 직접 고른 응시일이 있으면 그 날짜를, 없으면 다음 회차 시작일을 쓴다.

## 배포 (GitHub Pages)

빌드가 없으므로 저장소의 `main` 브랜치 루트를 그대로 Pages로 내보낸다.

```bash
python3 tools/check_data.py          # 검사 통과 후
git add -A && git commit -m "..."     # 커밋
git push                              # 1~2분 뒤 Pages에 반영
```

- `research/`(출제기준 원본 등)는 `.gitignore`로 저장소에 올리지 않는다.
- `.nojekyll`은 GitHub Pages가 파일을 가공하지 않고 그대로 내보내게 한다.
