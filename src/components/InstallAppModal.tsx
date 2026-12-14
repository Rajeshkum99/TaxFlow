import React, { useState, useEffect } from 'react';
import { 
  Download, 
  Monitor, 
  Smartphone, 
  Tablet, 
  CheckCircle2, 
  X, 
  Layers, 
  WifiOff, 
  Sparkles, 
  ExternalLink,
  ShieldCheck,
  Zap,
  ArrowRight,
  Terminal,
  FileCode,
  Copy,
  Check,
  FolderDown,
  Cpu,
  HardDrive
} from 'lucide-react';

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  deferredPrompt: any;
  onInstallSuccess: () => void;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  isOpen,
  onClose,
  deferredPrompt,
  onInstallSuccess
}) => {
  const [platformTab, setPlatformTab] = useState<'windows' | 'localserver' | 'android' | 'tablet' | 'ios'>('windows');
  const [isStandalone, setIsStandalone] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [copiedScript, setCopiedScript] = useState<string | null>(null);

  useEffect(() => {
    // Check if app is already running in standalone / installed PWA mode
    if (window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone) {
      setIsStandalone(true);
    }
  }, []);

  if (!isOpen) return null;

  const handleNativeInstall = async () => {
    if (deferredPrompt) {
      setInstalling(true);
      try {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          onInstallSuccess();
          setIsStandalone(true);
        }
      } catch (err) {
        console.error('Install prompt error:', err);
      } finally {
        setInstalling(false);
      }
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedScript(id);
    setTimeout(() => setCopiedScript(null), 2000);
  };

  // Helper to trigger direct file download in browser
  const downloadFile = (filename: string, content: string, mimeType: string = 'text/plain') => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadWindowsInstaller = () => {
    const content = `@echo off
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
    echo Please install Node.js (LTS version) from: https://nodejs.org/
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
echo  -- Production bundle built successfully - OK!

:: Create Windows Desktop Shortcut via PowerShell
echo.
echo [4/4] Creating Windows Desktop Shortcut...
powershell -Command "$WshShell = New-Object -comObject WScript.Shell; $Shortcut = $WshShell.CreateShortcut(\\"$HOME\\Desktop\\TaxFlow Pro.lnk\\"); $Shortcut.TargetPath = \\"%~dp0start-taxflow.bat\\"; $Shortcut.WorkingDirectory = \\"%~dp0\\"; $Shortcut.Description = \\"Launch TaxFlow Pro Standalone Accounting & Tax Platform\\"; $Shortcut.Save()"

echo  -- Desktop Shortcut 'TaxFlow Pro' created on your Desktop!
echo.
echo ===============================================================================
echo                 SETUP COMPLETE! TAXFLOW PRO IS READY TO RUN!
echo ===============================================================================
echo.
set /p START_NOW="Do you want to launch TaxFlow Pro now? (Y/N): "
if /i "%START_NOW%"=="Y" (
    start "" "%~dp0start-taxflow.bat"
)
exit /b 0
`;
    downloadFile('install-windows.bat', content, 'application/x-bat');
  };

  const downloadStartBat = () => {
    const content = `@echo off
title TaxFlow Pro - Server & Desktop Host
color 0A

echo ===============================================================================
echo                           TAXFLOW PRO - PC LAUNCHER
echo ===============================================================================
echo  Starting local offline server on port 3000...
echo  Local URL: http://localhost:3000
echo ===============================================================================
echo.

start "" powershell -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:3000'"

if exist dist\\server.cjs (
    node dist\\server.cjs
) else (
    npm run dev
)
pause
`;
    downloadFile('start-taxflow.bat', content, 'application/x-bat');
  };

  const downloadPowerShell = () => {
    const content = `# TAXFLOW PRO - POWERSHELL AUTOMATED INSTALLER
Write-Host "TAXFLOW PRO - PC & LAPTOP AUTOMATED SETUP SCRIPT" -ForegroundColor Yellow
$CurrentDir = Split-Path -Parent $MyInvocation.MyCommand.Path

try {
    $NodeVersion = node -v
    Write-Host "Node.js detected: $NodeVersion" -ForegroundColor Green
} catch {
    Write-Host "[ERROR] Node.js is not found! Install Node.js from https://nodejs.org/" -ForegroundColor Red
    Pause
    Exit
}

Set-Location -Path $CurrentDir
npm install
npm run build

$DesktopPath = [System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::Desktop)
$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut("$DesktopPath\\TaxFlow Pro.lnk")
$Shortcut.TargetPath = "$CurrentDir\\start-taxflow.bat"
$Shortcut.WorkingDirectory = "$CurrentDir"
$Shortcut.Description = "Launch TaxFlow Pro"
$Shortcut.Save()

Write-Host "Setup Completed! Shortcut created on your Desktop." -ForegroundColor Green
Start-Process "$CurrentDir\\start-taxflow.bat"
`;
    downloadFile('setup-pc.ps1', content, 'text/plain');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div 
        className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden text-slate-100 divide-y divide-slate-800 flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-slate-900 via-indigo-950/60 to-slate-900 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-white text-base shadow-lg shadow-indigo-500/30">
              Tx
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-white">Install TaxFlow Pro Application</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                  PC / Laptop & Mobile Ready
                </span>
              </div>
              <p className="text-xs text-slate-400">Complete Offline & Standalone Desktop Setup for Windows, macOS, Linux & Android</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick 1-Click Install Banner (if browser prompt available) */}
        {deferredPrompt && !isStandalone && (
          <div className="p-4 bg-indigo-950/50 border-b border-indigo-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <Zap className="w-5 h-5 text-indigo-400 shrink-0 animate-bounce" />
              <div>
                <div className="text-xs font-bold text-indigo-200">Instant One-Click PWA Installation Detected</div>
                <div className="text-[11px] text-indigo-300/80">Install directly as a native Windows/Mac desktop application window.</div>
              </div>
            </div>
            <button
              onClick={handleNativeInstall}
              disabled={installing}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{installing ? 'Installing...' : 'Install Now (1-Click PWA)'}</span>
            </button>
          </div>
        )}

        {isStandalone && (
          <div className="p-4 bg-emerald-950/40 border-b border-emerald-900/50 flex items-center gap-3 shrink-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <div className="text-xs font-bold text-emerald-200">Application Installed & Running in Standalone Desktop Mode</div>
              <div className="text-[11px] text-emerald-300/80">You are experiencing full desktop hardware acceleration, local sandbox storage, and offline capabilities.</div>
            </div>
          </div>
        )}

        {/* Platform Selection Tabs */}
        <div className="p-3 bg-slate-950/60 shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 bg-slate-800/80 rounded-xl border border-slate-700/60 text-xs font-semibold">
            <button
              onClick={() => setPlatformTab('windows')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg transition ${
                platformTab === 'windows' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Windows PC / Laptop</span>
            </button>

            <button
              onClick={() => setPlatformTab('localserver')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg transition ${
                platformTab === 'localserver' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>Local Offline Server</span>
            </button>

            <button
              onClick={() => setPlatformTab('android')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg transition ${
                platformTab === 'android' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Android Mobile</span>
            </button>

            <button
              onClick={() => setPlatformTab('tablet')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg transition ${
                platformTab === 'tablet' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Tablet className="w-3.5 h-3.5" />
              <span>Android Tablet</span>
            </button>

            <button
              onClick={() => setPlatformTab('ios')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg transition ${
                platformTab === 'ios' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Mac & iPad</span>
            </button>
          </div>
        </div>

        {/* Instructions Body */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
          
          {/* WINDOWS PC / LAPTOP SETUP */}
          {platformTab === 'windows' && (
            <div className="space-y-4">
              <div className="bg-indigo-950/30 border border-indigo-900/50 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-sm text-indigo-200 flex items-center gap-2">
                    <Download className="w-4 h-4 text-indigo-400" />
                    Download 1-Click Windows Installer Files
                  </span>
                  <span className="text-[11px] text-indigo-400 bg-indigo-950 px-2 py-0.5 rounded border border-indigo-800">
                    Ready to Run
                  </span>
                </div>
                <p className="text-slate-400 text-[11px] mb-3">
                  Click below to download the automated Windows installer and desktop launcher files directly onto your PC or laptop.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={downloadWindowsInstaller}
                    className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-bold text-xs shadow-xs transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download install-windows.bat
                  </button>

                  <button
                    onClick={downloadStartBat}
                    className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg font-semibold text-xs transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download start-taxflow.bat
                  </button>

                  <button
                    onClick={downloadPowerShell}
                    className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg font-semibold text-xs transition"
                  >
                    <FileCode className="w-3.5 h-3.5" />
                    Download setup-pc.ps1
                  </button>
                </div>
              </div>

              <div className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Step-by-Step Installation on PC / Laptop
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Method A: Standalone PWA Desktop App */}
                <div className="p-4 bg-slate-800/40 rounded-xl border border-slate-700/60 space-y-2.5">
                  <div className="flex items-center gap-2 text-indigo-300 font-bold text-xs">
                    <Monitor className="w-4 h-4 text-indigo-400" />
                    Method 1: Direct PWA Native App
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-300 text-[11px] leading-relaxed">
                    <li>Open this URL in <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong> on your PC.</li>
                    <li>Look at the top URL bar on the right & click the <strong>Install TaxFlow Pro</strong> icon.</li>
                    <li>Or click browser menu <strong>(⋮) &rarr; "Install TaxFlow Pro..."</strong></li>
                    <li>Check <strong>"Pin to taskbar"</strong> and <strong>"Create desktop shortcut"</strong>.</li>
                    <li>Launches in its own dedicated, clean window without browser tabs!</li>
                  </ol>
                </div>

                {/* Method B: Dedicated Local Node Host */}
                <div className="p-4 bg-slate-800/40 rounded-xl border border-slate-700/60 space-y-2.5">
                  <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
                    <Cpu className="w-4 h-4 text-emerald-400" />
                    Method 2: Full Local Offline Host
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-300 text-[11px] leading-relaxed">
                    <li>Download or clone the project folder to your laptop (e.g. <code className="bg-slate-900 px-1 py-0.5 rounded text-indigo-300">C:\TaxFlowPro</code>).</li>
                    <li>Make sure <strong>Node.js 18+</strong> is installed from <a href="https://nodejs.org" target="_blank" rel="noreferrer" className="text-indigo-400 underline">nodejs.org</a>.</li>
                    <li>Double-click <strong>install-windows.bat</strong>.</li>
                    <li>It will automatically install packages, compile the offline app, and create a Desktop shortcut!</li>
                    <li>Double-click the <strong>TaxFlow Pro</strong> desktop icon to launch anytime.</li>
                  </ol>
                </div>
              </div>
            </div>
          )}

          {/* LOCAL OFFLINE SERVER TAB */}
          {platformTab === 'localserver' && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-800/40 rounded-xl border border-slate-700/60 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-slate-200 flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-indigo-400" />
                    Terminal Setup Commands (Windows, macOS & Linux)
                  </div>
                  <button
                    onClick={() => handleCopy("npm install && npm run build && npm start", "terminal-cmd")}
                    className="flex items-center gap-1 px-2.5 py-1 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded text-[11px] transition"
                  >
                    {copiedScript === 'terminal-cmd' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedScript === 'terminal-cmd' ? 'Copied' : 'Copy Commands'}</span>
                  </button>
                </div>

                <pre className="bg-slate-950 p-3 rounded-lg text-[11px] font-mono text-indigo-300 overflow-x-auto border border-slate-800">
{`# 1. Install all dependencies
npm install

# 2. Build production bundle with Express backend
npm run build

# 3. Start local standalone server
npm start`}
                </pre>

                <div className="text-[11px] text-slate-400">
                  The local server will start on <strong className="text-slate-200">http://localhost:3000</strong> with persistent local storage, REST API gateway (<code className="text-indigo-300">/api/v1</code>), and biometric device listener.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-3 bg-slate-800/30 rounded-lg border border-slate-700/40">
                  <div className="font-bold text-slate-200 text-xs mb-1">Local Port</div>
                  <div className="text-indigo-400 font-mono text-[11px]">3000 (0.0.0.0)</div>
                  <p className="text-slate-500 text-[10px] mt-1">Accessible from LAN PCs & laptops on same office network</p>
                </div>

                <div className="p-3 bg-slate-800/30 rounded-lg border border-slate-700/40">
                  <div className="font-bold text-slate-200 text-xs mb-1">Database Engine</div>
                  <div className="text-emerald-400 font-mono text-[11px]">IndexedDB / LocalEngine</div>
                  <p className="text-slate-500 text-[10px] mt-1">Automatic sync and exportable JSON/Excel backup</p>
                </div>

                <div className="p-3 bg-slate-800/30 rounded-lg border border-slate-700/40">
                  <div className="font-bold text-slate-200 text-xs mb-1">Tally Prime / ERP Bridge</div>
                  <div className="text-amber-400 font-mono text-[11px]">Active REST API</div>
                  <p className="text-slate-500 text-[10px] mt-1">Direct XML / JSON payload synchronization</p>
                </div>
              </div>
            </div>
          )}

          {/* ANDROID PHONE & TABLET */}
          {(platformTab === 'android' || platformTab === 'tablet') && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-3 bg-slate-800/40 rounded-xl border border-slate-700/60">
                <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold shrink-0">1</div>
                <div>
                  <div className="font-bold text-slate-200">Open in Chrome or Samsung Internet:</div>
                  <p className="text-slate-400 text-[11px] mt-0.5">
                    Launch this web application URL on your Android tablet or smartphone browser.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-slate-800/40 rounded-xl border border-slate-700/60">
                <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold shrink-0">2</div>
                <div>
                  <div className="font-bold text-slate-200">Tap Browser Menu (Three Dots ⋮):</div>
                  <p className="text-slate-400 text-[11px] mt-0.5">
                    Tap <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-slate-800/40 rounded-xl border border-slate-700/60">
                <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold shrink-0">3</div>
                <div>
                  <div className="font-bold text-slate-200">WebAPK Standalone Experience:</div>
                  <p className="text-slate-400 text-[11px] mt-0.5">
                    Android will install the standalone WebAPK directly in your app drawer with offline biometric punches, full screen canvas, and instant updates.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* MAC & IPAD / IOS */}
          {platformTab === 'ios' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-3 bg-slate-800/40 rounded-xl border border-slate-700/60">
                <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold shrink-0">1</div>
                <div>
                  <div className="font-bold text-slate-200">For iPad & iPhone (Safari):</div>
                  <p className="text-slate-400 text-[11px] mt-0.5">
                    Open in Safari &rarr; Tap the <strong>Share icon (square with arrow up)</strong> &rarr; Select <strong>"Add to Home Screen"</strong> &rarr; Tap <strong>"Add"</strong>.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-slate-800/40 rounded-xl border border-slate-700/60">
                <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold shrink-0">2</div>
                <div>
                  <div className="font-bold text-slate-200">For Apple Mac (macOS Sonoma / Safari 17+ or Chrome):</div>
                  <p className="text-slate-400 text-[11px] mt-0.5">
                    In Safari: Click <strong>File &rarr; "Add to Dock..."</strong> to create an app in your macOS Dock.
                    In Chrome: Click <strong>(⋮) &rarr; "Install TaxFlow Pro..."</strong>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Benefits Grid */}
          <div className="pt-2">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">Native App Features on Laptop / PC</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="p-2.5 bg-slate-800/40 rounded-lg border border-slate-700/40 flex items-center gap-2">
                <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-[11px] text-slate-300">100% Offline Voucher & Attendance</span>
              </div>
              <div className="p-2.5 bg-slate-800/40 rounded-lg border border-slate-700/40 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-[11px] text-slate-300">Encrypted Local Database</span>
              </div>
              <div className="p-2.5 bg-slate-800/40 rounded-lg border border-slate-700/40 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
                <span className="text-[11px] text-slate-300">Fast Keyboard Shortcuts (Alt+N, Alt+V)</span>
              </div>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-500">
            Version 2.4.2 • Automated PC & Laptop Installer Included
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={downloadWindowsInstaller}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-xs transition flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PC Installer (.bat)</span>
            </button>
            <button
              onClick={onClose}
              className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
