# 가성비 단가 계산기 — 무료 웹툴 1호

생수·휴지·단백질 세제 등 최대 4개 상품의 **가격과 용량**을 넣으면
`kg↔g`, `L↔ml`, `팩×개수`를 자동 변환해 **100g당 · 100ml당 · 1개당** 최저가와
1위 대비 차이(%·원)를 바로 보여주는 정적 웹 앱입니다.

- 🌐 라이브(예정): https://value-picker-unit-calc.vercel.app/
- 🧵 만든 곳: 가성비 매거진 — https://www.threads.com/@value_picker_

## 기능

- 최대 4개 상품 한 번에 비교 (`kg↔g`, `L↔ml`, `팩×개수` 자동 변환)
- **🏆 최저가 1위** 배지 + 1위 대비 `%`·`원` 차이 표시
- 1탭 예시 프리셋: 💧 생수 비교 / 🧻 휴지 비교 / 🥛 단백질 비교
- 📋 결과 복사 버튼 (순위표 텍스트로 복사)
- 단위 계열(질량·부피·개수)이 섞이면 자동으로 따로 묶어서 공정하게 비교
- 하단 고정 배너 → Threads `@value_picker_`
- 제휴 추천 배너 2곳(상단·하단, `.promo-banner`) → 인포크링크 `https://link.inpock.co.kr/value_picker`
- 입력값은 브라우저(localStorage)에만 저장, 서버 전송 없음

## 기술 스택

- HTML + CSS + 바닐라 JS (빌드 도구·프레임워크·외부 폰트 없음)
- 파일: `index.html`, `styles.css`, `app.js`, `favicon.svg`, `og-image.png`, `robots.txt`, `sitemap.xml`

## 로컬에서 보기

```bash
# 방법 1: 그냥 index.html을 브라우저로 열기
open index.html

# 방법 2: 정적 서버
python3 -m http.server 8080
# → http://localhost:8080
```

## Vercel 배포

Vercel에서 이 저장소를 Import 하면 **프레임워크 없음(Other) · 빌드 명령 없음 · 출력 디렉터리 `.`**
그대로 정적 사이트로 배포됩니다. `vercel.json` 설정도 필요 없습니다.

```bash
# CLI로 배포할 경우
vercel --prod
```

## 광고·제휴 링크 넣는 위치

`index.html`에 인포크링크(`https://link.inpock.co.kr/value_picker`)로 연결되는
제휴 추천 배너 두 곳이 들어가 있습니다. 나중에 애드센스 광고로 바꾸고 싶으면
`<!-- [상단 제휴 배너] -->` / `<!-- [하단 제휴 배너] -->` 주석이 붙은
`<a class="promo-banner">` 블록을 통째로 지우고 그 자리에 애드센스 광고 단위 코드를 넣으면 됩니다.

| 슬롯 | 위치 | `data-ad-slot` |
| --- | --- | --- |
| 상단 | 프리셋 아래 | `unit-calc-top` |
| 하단 | 결과 카드 아래 | `unit-calc-bottom` |

## 구조

```
index.html      화면 + SEO/OG 메타 + JSON-LD
styles.css      반응형 스타일 (모바일 우선, 390px ~ 데스크톱)
app.js          단가 계산 로직 · 프리셋 · 결과 복사 · localStorage
favicon.svg     파비콘
og-image.png    OG/Twitter 공유 이미지 (1200×630)
robots.txt      검색 로봇 허용
sitemap.xml     사이트맵
```

## 문의

Threads **@value_picker_** (https://www.threads.com/@value_picker_)
