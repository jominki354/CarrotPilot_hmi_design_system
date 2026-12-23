# CarrotPilot HMI Design System

CarrotPilot 기기 주행 화면(C3 2160×1080, C4 536×240)의 디자인 토큰, 캔버스 컴포넌트와 지침입니다.

[갤러리](https://jominki354.github.io/CarrotPilot_hmi_design_system/) · [컴포넌트](https://jominki354.github.io/CarrotPilot_hmi_design_system/apps/gallery/components/) · [지침](https://jominki354.github.io/CarrotPilot_hmi_design_system/apps/gallery/guidelines/) · [시뮬레이터](https://jominki354.github.io/CarrotPilot_hmi_design_system/apps/simulator/)

## 로컬 실행

Node.js 24 · pnpm 10.26.0

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm serve
```

[로컬 갤러리](http://127.0.0.1:4173/) · Chrome 검증 `pnpm verify:hmi` `pnpm verify:site`

## 배포

GitHub Actions가 `main` 변경 시 또는 수동 실행 시 빌드와 검증을 거쳐 `site/`를 GitHub Pages에 배포합니다.
