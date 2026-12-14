@echo off
title 치지직 후원 애교 대사
cd /d "%~dp0"
rem 이 파일은 한글 Windows 기본 인코딩 CP949, 줄바꿈 CRLF로 저장해야 해요.

rem ---- 압축을 풀지 않고 실행했는지 확인 ----
if not exist "server.js" goto not_extracted

rem ---- Node.js 준비: runtime 폴더의 node.exe, 설치된 Node 22 이상, 자동으로 내려받기 순서 ----
set "NODE_URL=https://nodejs.org/dist/latest-v24.x"
set "NODE="
if exist "runtime\node.exe" set "NODE=runtime\node.exe"
if defined NODE goto node_ready
node -e "process.exit(+process.versions.node.split('.')[0]>=22?0:1)" >nul 2>&1
if not errorlevel 1 set "NODE=node"
if defined NODE goto node_ready
call :getnode
if not defined NODE goto end_pause

:node_ready
start "" http://localhost:7777/

rem ---- 업데이트 확인 후 실행. 조작 화면에서 업데이트를 누르면 다시 처음부터 ----
:run
"%NODE%" updater.js
"%NODE%" server.js
if %errorlevel%==42 goto run
goto end_pause

:not_extracted
echo.
echo  프로그램 파일을 찾지 못했어요.
echo  압축 파일 안에서 바로 실행하면 안 돼요.
echo  압축 파일을 오른쪽 클릭해서 [압축 풀기]를 한 뒤,
echo  풀린 폴더 안의 시작.bat을 실행해 주세요.
echo.
goto end_pause

:end_pause
pause
exit /b

rem =====================================================================
rem  Node.js 내려받기. 성공하면 NODE 변수를 정해요.
rem =====================================================================
:getnode
echo.
echo  처음 실행이라 프로그램에 필요한 Node.js를 내려받을게요. 약 90MB예요.
echo  한 번만 받으면 다음부터는 바로 켜져요. 창을 닫지 말고 기다려 주세요.
echo.
mkdir "runtime" >nul 2>&1
if not exist "runtime\" goto getnode_noperm
call :download "%NODE_URL%/win-x64/node.exe" "runtime\node.exe.part"
if errorlevel 1 goto getnode_fail
call :download "%NODE_URL%/SHASUMS256.txt" "runtime\SHASUMS256.txt"
if errorlevel 1 goto getnode_fail
echo  받은 파일이 정상인지 확인하는 중...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$h=(Get-FileHash 'runtime\node.exe.part' -Algorithm SHA256).Hash.ToLower(); if (@((Get-Content 'runtime\SHASUMS256.txt') -match ('^'+$h+'\s+win-x64/node\.exe$')).Count) { exit 0 } else { exit 1 }"
if errorlevel 1 goto getnode_badhash
del /q "runtime\SHASUMS256.txt" >nul 2>&1
move /y "runtime\node.exe.part" "runtime\node.exe" >nul
"runtime\node.exe" -v >nul 2>&1
if errorlevel 1 goto getnode_cantrun
set "NODE=runtime\node.exe"
echo  Node.js 준비 완료!
echo.
exit /b 0

:getnode_noperm
echo  이 폴더에는 파일을 만들 수 없어요.
echo  바탕화면이나 문서 폴더처럼 다른 곳에 압축을 풀고 다시 실행해 주세요.
exit /b 1

:getnode_fail
del /q "runtime\node.exe.part" "runtime\SHASUMS256.txt" >nul 2>&1
echo.
echo  Node.js를 내려받지 못했어요.
echo  - 인터넷이 연결돼 있는지 확인해 주세요.
echo  - 회사나 학교 인터넷이면 nodejs.org 접속이 막혀 있을 수 있어요.
echo  - 백신이 막았다면 이 폴더를 백신 예외로 추가해 주세요.
echo  다시 실행하면 처음부터 다시 받아요.
exit /b 1

:getnode_badhash
del /q "runtime\node.exe.part" "runtime\SHASUMS256.txt" >nul 2>&1
echo.
echo  받은 파일이 깨져 있어서 지웠어요. 다시 실행해 주세요.
exit /b 1

:getnode_cantrun
del /q "runtime\node.exe" >nul 2>&1
echo.
echo  Node.js를 실행하지 못했어요.
echo  - 백신이 node.exe를 막았다면 이 폴더를 백신 예외로 추가하고 다시 실행해 주세요.
echo  - Windows 10 이상, 64비트 Windows에서만 쓸 수 있어요.
exit /b 1

rem ---- 파일 받기: curl.exe로 받고, 안 되면 PowerShell로 다시 받기 ----
rem 사용법: call :download 주소 저장할파일
:download
del /q "%~2" >nul 2>&1
where curl.exe >nul 2>&1
if errorlevel 1 goto download_ps
curl.exe -fL --retry 2 --connect-timeout 20 --progress-bar -o "%~2" "%~1"
if not errorlevel 1 exit /b 0
del /q "%~2" >nul 2>&1
echo  다른 방법으로 다시 받아 볼게요...
:download_ps
powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $ProgressPreference='SilentlyContinue'; Invoke-WebRequest -UseBasicParsing '%~1' -OutFile '%~2'" 2>nul
if errorlevel 1 goto download_fail
if not exist "%~2" goto download_fail
exit /b 0
:download_fail
del /q "%~2" >nul 2>&1
exit /b 1
