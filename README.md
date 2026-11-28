# Antigravity Custom

Google Antigravity 데스크톱 앱을 위한 초경량 클린룸 커스터마이징 플러그인입니다.  
`app.asar` 원본을 전혀 건드리지 않고, 한국 사용자가 매일 쓰는 핵심 요소만 미니멀하게 개선합니다.

## ✨ 제미나이야 해줘 (복붙 10초 설치)

Antigravity 채팅창에 OS에 맞는 문장을 그대로 복사해서 붙여넣으면 알아서 설치해 줍니다.

**macOS**
```text
https://github.com/cjscld/ccc-Antigravity-custom.git 이 저장소를 ~/.local/share/ccc-antigravity-custom 에 클론하고, Node.js 22+ 확인 및 npm run check 통과 후 ./scripts/install-macos.sh 를 실행해서 Antigravity 플러그인으로 설치해 줘. (app.asar 원본 수정이나 전역 npm 설치는 하지 말고, 설치가 끝나면 처음 1회 적용을 위해 ./scripts/launch-macos.sh --relaunch 실행 방법도 안내해 줘.)
```

**Windows**
```text
https://github.com/cjscld/ccc-Antigravity-custom.git 이 저장소를 %LOCALAPPDATA%\ccc-antigravity-custom 에 클론하고, Node.js 22+ 확인 및 npm run check 통과 후 powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-windows.ps1 를 실행해서 Antigravity 플러그인으로 설치해 줘. (app.asar 원본 수정이나 전역 npm 설치는 하지 말고, 설치가 끝나면 Antigravity 재실행 방법도 안내해 줘.)
```

**삭제 (100% 순정 원복)**
- **macOS**: `~/.local/share/ccc-antigravity-custom/scripts/uninstall-macos.sh 를 실행해서 antigravity-custom 플러그인을 완전히 제거하고 순정 상태로 원복해 줘.`
- **Windows**: `powershell -NoProfile -ExecutionPolicy Bypass -File "%LOCALAPPDATA%\ccc-antigravity-custom\scripts\uninstall-windows.ps1" 를 실행해서 antigravity-custom 플러그인을 완전히 제거하고 순정 상태로 원복해 줘.`

---

## 주요 기능

1. **메인 화면 최소 한글화**
   - 좌측 사이드바 6개 항목: `New Conversation` → `새 채팅`, `Automations` → `예약`, `Customizations` → `플러그인`, `Projects` → `프로젝트`, `Conversations` → `최근`, `Settings` → `설정`
   - 입력창 안내문: `Ask anything, @ to mention, / for actions` → `Gemini와 함께 작업하세요` (`Auto` 권한 프리셋 라벨은 순정 유지)
2. **원형 컨텍스트 윈도우 게이지 + 호버 툴팁**
   - 입력창 하단 `Auto` 버튼 왼쪽에 ~16px 미니멀 원형 진행 링을 표시합니다(React `#root` 바깥 포털 배치로 이미지 첨부·대기/실행 전환 시에도 위치 고정).
   - 마우스 호버 시 컨텍스트 점유율(%)과 사용/최대 토큰을 줄바꿈 깨짐 없이 한눈에 보여줍니다.
3. **현재 하는 일 미니멀 한글 번역**
   - 도구 라벨(`Edited` → `수정됨`, `Created` → `생성됨`, `Analyzed` → `분석함`, `Ran` → `실행됨`), 경과 시간(`Thinking for 13s` → `생각 중 13초`, `Worked for 57s` → `57초 동안 작업함`, `2m 50s` → `2분 50초`)은 오프라인 로컬 사전으로 즉시 치환합니다.
   - 파일명(`overlay.js`, `SPEC.md` 등)과 코드 블록은 번역 대상에서 철저히 제외합니다.
   - 기본값(`local`)은 완전 오프라인(외부 전송 0)이며, 원할 때만 선택(opt-in)으로 `google`(무키 번역) 또는 `openai`(Gemini API / OpenAI / 로컬 LLM 등 OpenAI 호환 API)를 켤 수 있습니다.
4. **네이티브 설정창 `한글패치` 탭**
   - 좌측 하단 **`설정` → `한글패치`**에서 기능별 토글과 번역 모드(`로컬` / `Google 번역` / `OpenAI 호환 API`)를 바로 전환할 수 있습니다.

## 요구 사항

- **Node.js 22+** (외부 npm 패키지 의존성 0개)
- **macOS** & **Windows** 지원

## 직접 설치 및 실행

### macOS
```bash
git clone https://github.com/cjscld/ccc-Antigravity-custom.git ~/.local/share/ccc-antigravity-custom
cd ~/.local/share/ccc-antigravity-custom
./scripts/install-macos.sh
```
- **자동 실행 (기본 활성)**: 평소처럼 Dock/Spotlight에서 `Antigravity`를 실행하면, 네이티브 플러그인 사이드카가 콜드스타트(실행 30초 이내) 시 `--remote-debugging-port=0`이 없는 경우에만 우아하게 1회 자동 릴레이해 연결합니다(별도 LaunchAgent 없음, 작업 중인 세션 중단 없음, 15초 쿨다운 보호).
- **수동 실행 래퍼(선택)**: 자동 릴레이를 끄고 싶으면 **`설정` → `한글패치`**에서 `앱 실행 시 자동 연결 (CDP 릴레이)`을 끈 뒤 `./scripts/launch-macos.sh --relaunch`로 실행하세요.

### Windows (PowerShell)
```powershell
git clone https://github.com/cjscld/ccc-Antigravity-custom.git "$env:LOCALAPPDATA\ccc-antigravity-custom"
cd "$env:LOCALAPPDATA\ccc-antigravity-custom"
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-windows.ps1
```
- **바로가기 자동 연동 (재실행 깜빡임 0)**: 설치 시 시작 메뉴·바탕화면·작업 표시줄의 `Antigravity.lnk` 바로가기에 `--remote-debugging-port=0` 플래그를 안전하게 추가하고 원본 인자를 백업합니다(`-NoShortcutPatch`로 건너뛸 수 있음). 바로가기 없이 직접 실행한 경우에도 콜드스타트 자동 릴레이가 보조로 동작합니다.
- **수동 실행 래퍼(선택)**: `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\launch-windows.ps1 -Relaunch`

## 설정 제어 (UI 또는 CLI)

설정 파일은 `~/.gemini/antigravity/sidecar_data/antigravity-custom/config.json`에 저장됩니다(macOS `0600` 권한).

- **UI**: Antigravity 좌측 하단 **`설정` → `한글패치`** 탭에서 클릭만으로 즉시 전환
- **CLI**:
  ```bash
  # 상태 및 설정 확인 (API 키는 자동 마스킹)
  node src/cli.mjs status

  # 번역 모드 전환 (재시작 불필요, 실시간 반영)
  node src/cli.mjs mode local    # 기본값: 오프라인 로컬 사전·패턴 치환
  node src/cli.mjs mode google   # 선택: 키 없이 쓰는 구글 번역 (캐시 + 실패 시 원문 유지)

  # 선택: OpenAI 호환 API (예: Gemini API OpenAI 호환 엔드포인트)
  node src/cli.mjs openai \
    --url https://generativelanguage.googleapis.com/v1beta/openai \
    --model gemini-2.5-flash-lite \
    --key "<YOUR_API_KEY>"

  # 개별 기능 토글
  node src/cli.mjs toggle sidebarKo on
  node src/cli.mjs toggle contextGauge on
  node src/cli.mjs toggle statusTranslate on
  ```

## 변경 범위와 원복 방법

- **원본 앱 무수정**: `Antigravity.app` / `Antigravity.exe` 및 `app.asar`를 전혀 수정하지 않습니다.
- **로컬 한정 통신**: CDP 연결은 `127.0.0.1` 루프백만 허용하며 별도 포트를 열지 않습니다(`Runtime.addBinding` 사용).
- **100% 순정 원복**:
  - **macOS**: `./scripts/uninstall-macos.sh` (설정 데이터까지 삭제 시 `--purge-data`)
  - **Windows**: `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\uninstall-windows.ps1` (설정 데이터까지 삭제 시 `-PurgeData` · 바로가기 원본 인자까지 자동 복원)

## 테스트

```bash
npm run check
```

## 라이선스 & 참고

- **License**: [MIT](./LICENSE) (Clean-room implementation)
- **Inspired by**: [obsidian-prism](https://github.com/RMvdesi/obsidian-prism), [antigrative-dashboard](https://github.com/ATtacK030130/antigrative-dashboard), [antigravity-langpack](https://github.com/CHANPAJN/antigravity-langpack)
