@echo off
rem Run the app on this PC before it goes anywhere near the phone.
rem
rem Double-clicking index.html does NOT work: the app is built from ES modules,
rem and a browser refuses to load those over file:// . It needs to be served
rem over http, which is all this does -- no build, no install, no network.
rem
rem Close this window to stop the server.

cd /d "%~dp0"
start "" http://127.0.0.1:8765/index.html
echo.
echo   GymApp is at  http://127.0.0.1:8765/index.html
echo   Close this window when you are done.
echo.
python -m http.server 8765 --bind 127.0.0.1
