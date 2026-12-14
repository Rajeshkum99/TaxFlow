@echo off
title TaxFlow Pro - PC & Laptop Installer
color 0B

echo ===============================================================================
echo            TAXFLOW PRO - PC & LAPTOP AUTOMATED SETUP INSTALLER
echo        Unified GST, Income Tax, TDS, Payroll & ERP Accounting Platform
echo ===============================================================================
echo.

:: Check for Node.js
echo [1/4] Checking system prerequisites...
node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not detected on your PC/Laptop!
    echo.
    echo Please install Node.js (LTS version recommended) from:
    echo https://nodejs.org/
    echo.
    echo After installing Node.js, run this installer again.
    echo.
    pause
    exit /b 1
)

for /f "tokens=*" %%i in ('node -v') do set NODE_VER=%%i
echo  -- Node.js is installed (%NODE_VER%) - OK!

:: Install dependencies
echo.
echo [2/4] Installing application dependencies and packages...
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Failed to install npm dependencies. Please check internet connection.
    pause
    exit /b 1
)
echo  -- Dependencies installed successfully - OK!

:: Build production bundle
echo.
echo [3/4] Building optimized offline desktop application bundle...
call npm run build
if %errorlevel% neq 0 (
    echo [WARNING] Production build encountered a warning, falling back to direct server mode.
) else (
    echo  -- Production bundle built successfully - OK!
)

:: Create Windows Desktop Shortcut via PowerShell
echo.
echo [4/4] Creating Windows Desktop Shortcut...
powershell -Command "$WshShell = New-Object -comObject WScript.Shell; $Shortcut = $WshShell.CreateShortcut(\"$HOME\Desktop\TaxFlow Pro.lnk\"); $Shortcut.TargetPath = \"%~dp0start-taxflow.bat\"; $Shortcut.WorkingDirectory = \"%~dp0\"; $Shortcut.Description = \"Launch TaxFlow Pro Standalone Accounting & Tax Platform\"; $Shortcut.Save()"

echo  -- Desktop Shortcut 'TaxFlow Pro' created on your Desktop!
echo.
echo ===============================================================================
echo                 SETUP COMPLETE! TAXFLOW PRO IS READY TO RUN!
echo ===============================================================================
echo.
echo You can now start TaxFlow Pro anytime by:
echo  1. Double clicking the 'TaxFlow Pro' icon on your Desktop.
echo  2. Or running 'start-taxflow.bat' in this folder.
echo.
set /p START_NOW="Do you want to launch TaxFlow Pro now? (Y/N): "
if /i "%START_NOW%"=="Y" (
    start "" "%~dp0start-taxflow.bat"
)

exit /b 0
