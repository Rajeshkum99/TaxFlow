# TaxFlow Pro - PC & Laptop Installation Guide

This guide explains how to install and run **TaxFlow Pro** as a standalone application on your **Windows PC, Laptop, Mac, Linux, or Mobile device**.

---

## Method 1: Instant PWA Native Desktop App (Recommended for most users)
No coding or terminal required.

1. Open TaxFlow Pro in **Google Chrome** or **Microsoft Edge**.
2. Click the **"Install App"** button in the top navigation bar (or the Install icon in the browser URL bar).
3. Click **Install**.
4. Check **"Pin to Taskbar"** and **"Create Desktop Shortcut"**.
5. The application will now run in a standalone native desktop window with offline data caching and full hardware acceleration.

---

## Method 2: 1-Click Automated Windows Installer (.bat script)

For dedicated local installation with a private local server:

1. Download or extract the TaxFlow Pro folder onto your PC or Laptop (e.g. `C:\TaxFlowPro`).
2. Make sure **Node.js** (version 18+) is installed on your PC from [nodejs.org](https://nodejs.org/).
3. Double-click **`install-windows.bat`**.
4. The installer will automatically:
   - Verify your Node.js runtime
   - Install all required packages (`npm install`)
   - Build the high-performance local production bundle (`npm run build`)
   - Create a **"TaxFlow Pro"** desktop shortcut icon on your Windows Desktop
   - Prompt you to launch the application immediately
5. Double-click the **TaxFlow Pro** icon on your Desktop anytime to launch!

---

## Method 3: PowerShell Script (Windows 10/11)

1. Right-click on **`setup-pc.ps1`** and select **Run with PowerShell**.
2. Or open PowerShell in the project directory and run:
   ```powershell
   Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
   .\setup-pc.ps1
   ```

---

## Method 4: Manual Terminal Setup (Windows, macOS & Linux)

If you prefer using command line:

```bash
# 1. Install dependencies
npm install

# 2. Build the production application
npm run build

# 3. Start the application
npm start
```
Open your browser and navigate to: **`http://localhost:3000`**.

---

## Offline Features Supported on PC/Laptop
- **Full Accounting & Ledgers**: Local voucher recording, GSTR-1 JSON generator, Form 26Q TDS challans.
- **Biometric Attendance & Payroll Engine**: Offline punch logging, statutory EPF/ESIC/PT calculations.
- **Data Export & Backup**: Instant JSON/Excel export of all vouchers, employees, and tax returns.
- **Tally & ERP Integration**: Local REST API endpoints on `http://localhost:3000/api/v1` for syncing with local Tally Prime.
