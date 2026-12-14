# ===============================================================================
# TAXFLOW PRO - POWERSHELL AUTOMATED INSTALLER & SHORTCUT CREATOR
# ===============================================================================

Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "         TAXFLOW PRO - PC & LAPTOP AUTOMATED SETUP SCRIPT        " -ForegroundColor Yellow
Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host ""

$CurrentDir = Split-Path -Parent $MyInvocation.MyCommand.Path

# 1. Check Node.js
Write-Host "[1/4] Checking Node.js runtime..." -ForegroundColor Green
try {
    $NodeVersion = node -v
    Write-Host " -- Node.js detected: $NodeVersion" -ForegroundColor Gray
} catch {
    Write-Host "[ERROR] Node.js is not found! Please install Node.js from https://nodejs.org/" -ForegroundColor Red
    Pause
    Exit
}

# 2. Run npm install
Write-Host "[2/4] Installing application dependencies..." -ForegroundColor Green
Set-Location -Path $CurrentDir
npm install

# 3. Build Production
Write-Host "[3/4] Compiling offline desktop bundle..." -ForegroundColor Green
npm run build

# 4. Create Desktop Shortcut
Write-Host "[4/4] Creating Windows Desktop Shortcut..." -ForegroundColor Green
$DesktopPath = [System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::Desktop)
$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut("$DesktopPath\TaxFlow Pro.lnk")
$Shortcut.TargetPath = "$CurrentDir\start-taxflow.bat"
$Shortcut.WorkingDirectory = "$CurrentDir"
$Shortcut.Description = "Launch TaxFlow Pro - India Tax & ERP Accounting"
$Shortcut.Save()

Write-Host " -- Desktop Shortcut created at: $DesktopPath\TaxFlow Pro.lnk" -ForegroundColor Cyan
Write-Host ""
Write-Host "=================================================================" -ForegroundColor Green
Write-Host "     SETUP COMPLETED SUCCESSFULLY! TAXFLOW PRO IS INSTALLED.     " -ForegroundColor Green
Write-Host "=================================================================" -ForegroundColor Green
Write-Host ""

$Choice = Read-Host "Would you like to launch TaxFlow Pro now? (Y/N)"
if ($Choice -eq 'Y' -or $Choice -eq 'y') {
    Start-Process "$CurrentDir\start-taxflow.bat"
}
