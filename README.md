# 냉장고를 부탁해 (nengbu)

냉장고에 있는 재료를 넣으면 오늘부터 일주일 식단을 짜 주는 앱입니다.

## 기능

- **재료 넣기**: 종류(전체 또는 특정 종류), 재료 이름, 냉장·냉동·실온만 입력합니다. 종류를 고르면 이름 자동완성에 그 종류 재료만 나옵니다. 양은 적지 않고, 넣은 날짜는 자동으로 기록됩니다. 이름을 치면 종류와 보관 방식이 자동으로 채워집니다 (예: 고등어 → 해산물·냉동).
- **주간 식단**: 아침·점심·저녁(설정에서 선택) 7일치를 **있는 재료로만** 짭니다. 재료를 1~2가지 사면 만들 수 있는 메뉴는 날마다 **추천 식단**으로 따로 보여 주고, 골라서 끼니에 넣을 수 있습니다(제철 우선).
- **우선 소진**: 냉장·실온 보관 기준이 3일 이하인 재료(고기·해산물 등 금방 상하는 재료)는 자동으로 우선 소진되고, 재료마다 직접 지정·해제할 수 있습니다. 우선 소진 재료는 앞쪽 날짜 식단에 먼저 들어갑니다.
- **어린이 설정**: 켜면 매운 메뉴를 빼고 아이들이 잘 먹는 메뉴를 먼저 넣습니다.
- **레시피 115가지**: 모든 메뉴에 조리 순서와 유튜브 영상 검색 링크가 있습니다. 오래된 재료를 먼저 쓰고, 같은 메뉴는 이틀 연속 넣지 않으며, 한 주에 최대 2번까지만 넣습니다.
- **재료를 빼면 자동 변경**: 재료를 빼면 오늘 이후 식단 중 그 재료가 필요한 끼니만 다른 메뉴로 바뀝니다. 지난 날짜와 상관없는 끼니는 그대로 두고, 바뀐 끼니에는 "○○ 대신" 표시가 붙습니다.
- **오래된 재료 알림**: 넣은 날짜 기준으로 경과 일수를 보여 주고, 기준을 넘으면 "오래됐어요", 기준 며칠 전부터는 "곧 오래됨"으로 표시합니다. 기준 일수는 종류·보관 방식별로 설정에서 바꿀 수 있습니다.
  - 기본값 (냉장/냉동/실온, 일): 채소 7/60/14, 과일 7/90/5, 육류 3/90/1, 해산물 2/60/1, 달걀·유제품 14/60/7, 두부·콩 5/60/1, 김치·반찬 30/90/3, 가공식품 14/90/90, 곡류·면 30/90/180, 기타 7/60/14
- **제철 추천과 장보기**: 이번 달 제철 메뉴를 보여 주고, 없는 재료는 장보기 목록에 담을 수 있습니다. 냉장고 재료가 적어 식단이 비는 끼니는 재료 2가지까지 사면 되는 메뉴(제철 우선)로 채우고 "사야 함"으로 표시합니다 (설정에서 끌 수 있음). 장본 재료는 "냉장실에 넣기" 한 번으로 냉장고에 들어가고 식단이 다시 짜집니다.

데이터는 v1에서는 기기 안(localStorage)에만 저장됩니다.

## 구조

```
packages/core   공통 로직 (TypeScript, UI·플랫폼 의존성 없음)
  catalog.ts      재료 사전 (별칭·자동 분류)
  recipes.ts      레시피 + 제철 월
  freshness.ts    보관 기간 알림
  planner.ts      주간 식단 생성 / 재료 변경 시 재계획 / 메뉴 바꾸기
  seasonal.ts     제철 추천
  shopping.ts     장보기
  state.ts        앱 상태 reducer (모든 화면 동작이 여기를 거침)
  storage.ts      저장소 어댑터 인터페이스
apps/web        React + Vite 웹앱 (PWA, Capacitor 설정 포함)
```

식단 규칙은 모두 `@nengbu/core`의 순수 함수에 있어서, 웹·안드로이드·iOS가 같은 로직을 씁니다. 플랫폼마다 다른 것은 화면과 `StorageAdapter`(저장소)뿐입니다.

## 배포 (GitHub Pages)

`main`에 머지되면 `.github/workflows/deploy.yml`이 테스트·빌드 후 GitHub Pages로 배포합니다.
주소: https://yjinmo.github.io/nengbu/

처음 한 번은 저장소 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 설정해야 할 수 있습니다.

## 레시피 출처

조리 순서는 만개의레시피, 농사로, 유튜브 요리 채널 등 인터넷에 공개된 레시피를 참고해 요약했습니다 (`packages/core/src/recipeSteps.ts`).
앱에서 메뉴를 누르면 해당 메뉴의 유튜브 영상 검색과 만개의레시피 검색으로 바로 이동할 수 있어, 최신 영상·레시피를 볼 수 있습니다.

## 실행

```bash
npm install
npm run dev        # 웹앱 개발 서버
npm test           # 공통 로직 테스트
npm run typecheck
npm run build      # apps/web/dist 에 빌드
```

## 안드로이드·iOS로 확장하기

두 가지 방법을 염두에 두고 나눠 두었습니다.

1. **Capacitor (지금 웹앱을 그대로 감싸기, 가장 빠름)**
   ```bash
   cd apps/web
   npm install @capacitor/android @capacitor/ios
   npm run cap:android   # android/ 프로젝트 생성 (Android Studio 필요)
   npm run cap:ios       # ios/ 프로젝트 생성 (macOS + Xcode 필요)
   npm run cap:sync      # 웹 빌드 후 앱 프로젝트에 반영
   ```
   저장소는 `@capacitor/preferences`로 `StorageAdapter`를 구현해 `apps/web/src/store.ts`의 `webStorage`를 바꾸면 됩니다. 오래된 재료 알림을 푸시로 보내려면 `@capacitor/local-notifications`를 붙이면 됩니다.

2. **React Native / Expo (네이티브 화면이 필요할 때)**
   `apps/mobile`을 새로 만들고 `@nengbu/core`를 그대로 가져다 씁니다. `reduce`, `freshnessAlerts`, `seasonalRecommendations` 등은 DOM을 쓰지 않으므로 수정 없이 동작하고, 저장소만 AsyncStorage 어댑터로 구현하면 됩니다.
