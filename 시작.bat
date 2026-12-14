@echo off
title 치지직 후원 애교 대사
cd /d "%~dp0"

rem ---- Node.js 준비: runtime 폴더의 node.exe, 설치된 Node 22 이상, 자동으로 내려받기 순서 ----
set "NODE="
if exist "runtime\node.exe" set "NODE=runtime\node.exe"
if not defined NODE (
  node -e "process.exit(+process.versions.node.split('.')[0]>=22?0:1)" > nul 2>&1
  if not errorlevel 1 set "NODE=node"
)
if not defined NODE (
  echo 처음 실행이라 프로그램 실행에 필요한 Node.js를 내려받고 있어요. 약 90MB, 잠시만 기다려 주세요...
  if not exist "runtime" mkdir "runtime"
  powershell -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference='SilentlyContinue'; Invoke-WebRequest -UseBasicParsing 'https://nodejs.org/dist/latest-v24.x/win-x64/node.exe' -OutFile 'runtime\node.exe.part'"
  if errorlevel 1 del /q "runtime\node.exe.part" > nul 2>&1
  if exist "runtime\node.exe.part" move /y "runtime\node.exe.part" "runtime\node.exe" > nul
  set "NODE=runtime\node.exe"
)
if not exist "%NODE%" if not "%NODE%"=="node" (
  echo Node.js를 내려받지 못했어요. 인터넷 연결을 확인하고 다시 실행해 주세요.
  pause
  exit /b
)

start "" http://localhost:7777/

rem ---- 업데이트 확인 후 실행. 이 파일은 한글 Windows 기본 인코딩 CP949로 저장해야 해요. 조작 화면에서 업데이트를 누르면 다시 처음부터 ----
:run
"%NODE%" updater.js
"%NODE%" server.js
if %errorlevel%==42 goto run
pause
