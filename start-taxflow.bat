@echo off
title TaxFlow Pro - Server & Desktop Host
color 0A

echo ===============================================================================
echo                           TAXFLOW PRO - PC LAUNCHER
echo ===============================================================================
echo  Starting local offline server on port 3000...
echo  Local URL: http://localhost:3000
echo ===============================================================================
echo.

:: Start the browser / standalone app after 2 seconds
start "" powershell -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:3000'"

:: Launch node server or npm run dev
if exist dist\server.cjs (
    node dist\server.cjs
) else (
    npm run dev
)

pause
