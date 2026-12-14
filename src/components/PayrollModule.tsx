import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Clock, 
  Calendar, 
  DollarSign, 
  FileText, 
  FileDown, 
  Plus, 
  CheckCircle2, 
  AlertCircle, 
  Search, 
  Filter, 
  Play, 
  MapPin, 
  Fingerprint, 
  Smartphone, 
  Globe, 
  Building, 
  CreditCard, 
  ShieldCheck,
  RefreshCw,
  Eye,
  Trash2,
  Edit,
  ArrowRight,
  TrendingUp,
  Award,
  ChevronRight,
  Sparkles,
  Send
} from 'lucide-react';
import { 
  Employee, 
  AttendanceRecord, 
  PayrollRun, 
  Payslip, 
  ClientCompany, 
  UserProfile, 
  AttendanceStatus, 
  PunchMethod 
} from '../types';
import { calculateEmployeeSalary, exportPayslipPDF, exportPayrollRegisterCSV } from '../services/payrollService';

interface PayrollModuleProps {
  company: ClientCompany;
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  activeUser: UserProfile;
  onAddEmployee: (emp: Employee) => void;
  onUpdateEmployee: (emp: Employee) => void;
  onRecordAttendance: (record: AttendanceRecord) => void;
  onPostSalaryJournalToLedger?: (payrollRun: PayrollRun) => void;
}

export const PayrollModule: React.FC<PayrollModuleProps> = ({
  company,
  employees,
  attendanceRecords,
  activeUser,
  onAddEmployee,
  onUpdateEmployee,
  onRecordAttendance,
  onPostSalaryJournalToLedger
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'attendance' | 'payroll' | 'employees' | 'payslips'>('attendance');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('All');
  
  // Real-time Clock Timer
  const [currentTime, setCurrentTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Live Punch State
  const [selectedEmpForPunch, setSelectedEmpForPunch] = useState<string>(employees[0]?.id || '');
  const [punchStatus, setPunchStatus] = useState<AttendanceStatus>('Present');
  const [punchMethod, setPunchMethod] = useState<PunchMethod>('Web PWA');
  const [punchLocation, setPunchLocation] = useState('Cyber Tower Office (GPS Verified)');
  const [punchRemarks, setPunchRemarks] = useState('');
  const [isPunching, setIsPunching] = useState(false);
  const [punchSuccessMsg, setPunchSuccessMsg] = useState<string | null>(null);

  // Payroll Calculation State
  const [selectedMonth, setSelectedMonth] = useState('August 2026');
  const [selectedYear, setSelectedYear] = useState(2026);
  const [payrollRuns, setPayrollRuns] = useState<PayrollRun[]>([]);
  const [activePayslips, setActivePayslips] = useState<Payslip[]>([]);
  const [selectedPayslipForView, setSelectedPayslipForView] = useState<Payslip | null>(null);

  // New Employee Modal State
  const [isAddEmpModalOpen, setIsAddEmpModalOpen] = useState(false);
  const [newEmpData, setNewEmpData] = useState<Partial<Employee>>({
    name: '',
    empCode: `APX-00${employees.length + 1}`,
    email: '',
    phone: '',
    designation: '',
    department: 'Engineering',
    pan: '',
    uan: '',
    bankAccount: '',
    bankIfsc: '',
    bankName: 'HDFC Bank',
    basicMonthly: 35000,
    hraMonthly: 17500,
    daMonthly: 0,
    specialAllowanceMonthly: 12500,
    conveyanceMonthly: 2000,
    otherAllowanceMonthly: 1000,
    ptMonthly: 200,
    pfDeductionOpted: true,
    esiEligible: false,
    taxRegime: 'New',
    tdsMonthlyEstimated: 1200,
    status: 'Active'
  });

  // Calculate Payslips for the current selected month
  useEffect(() => {
    const calculated = employees.map((emp) =>
      calculateEmployeeSalary(emp, selectedMonth, selectedYear, attendanceRecords, 30)
    );
    setActivePayslips(calculated);
  }, [employees, attendanceRecords, selectedMonth, selectedYear]);

  // Handle Real-Time Punch In / Out
  const handleLivePunch = (e: React.FormEvent) => {
    e.preventDefault();
    setIsPunching(true);

    const emp = employees.find((e) => e.id === selectedEmpForPunch);
    if (!emp) {
      setIsPunching(false);
      return;
    }

    const timeStr = currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const todayDateStr = currentTime.toISOString().split('T')[0];

    // Check if punch exists for today
    const existingRec = attendanceRecords.find(
      (a) => a.employeeId === emp.id && a.date === todayDateStr
    );

    const newRecord: AttendanceRecord = {
      id: existingRec ? existingRec.id : `att-${Date.now()}`,
      companyId: company.id,
      employeeId: emp.id,
      employeeName: emp.name,
      empCode: emp.empCode,
      department: emp.department,
      date: todayDateStr,
      punchInTime: existingRec?.punchInTime || timeStr,
      punchOutTime: existingRec?.punchInTime ? timeStr : '',
      status: punchStatus,
      workHours: existingRec?.punchInTime ? 8.5 : 0,
      lateMinutes: currentTime.getHours() >= 10 ? (currentTime.getHours() - 9) * 60 + currentTime.getMinutes() : 0,
      overtimeHours: 0,
      location: punchLocation,
      punchMethod,
      remarks: punchRemarks || 'Real-time punch recorded via TaxFlow Pro PWA',
      syncedWithDevice: true,
      timestamp: new Date().toISOString()
    };

    setTimeout(() => {
      onRecordAttendance(newRecord);
      setIsPunching(false);
      setPunchSuccessMsg(`Live Attendance Punched for ${emp.name} at ${timeStr}`);
      setTimeout(() => setPunchSuccessMsg(null), 4000);
      setPunchRemarks('');
    }, 400);
  };

  // Quick Bulk Mark Present
  const handleBulkMarkPresent = () => {
    const todayDateStr = currentTime.toISOString().split('T')[0];
    employees.forEach((emp) => {
      const existing = attendanceRecords.find(
        (a) => a.employeeId === emp.id && a.date === todayDateStr
      );
      if (!existing) {
        onRecordAttendance({
          id: `att-bulk-${emp.id}-${Date.now()}`,
          companyId: company.id,
          employeeId: emp.id,
          employeeName: emp.name,
          empCode: emp.empCode,
          department: emp.department,
          date: todayDateStr,
          punchInTime: '09:00:00 AM',
          punchOutTime: '06:00:00 PM',
          status: 'Present',
          workHours: 9.0,
          lateMinutes: 0,
          overtimeHours: 0,
          location: 'Office Biometric Device Bulk Sync',
          punchMethod: 'Biometric Device',
          syncedWithDevice: true,
          timestamp: new Date().toISOString()
        });
      }
    });
    setPunchSuccessMsg(`Bulk Marked ${employees.length} Employees as Present for Today.`);
    setTimeout(() => setPunchSuccessMsg(null), 4000);
  };

  // Run Monthly Payroll
  const handleRunPayroll = () => {
    const totalGross = activePayslips.reduce((acc, p) => acc + p.grossEarnings, 0);
    const totalDeductions = activePayslips.reduce((acc, p) => acc + p.totalDeductions, 0);
    const totalNetPay = activePayslips.reduce((acc, p) => acc + p.netPayable, 0);
    const totalEPF = activePayslips.reduce((acc, p) => acc + (p.epfEmployee + p.epfEmployer), 0);
    const totalESIC = activePayslips.reduce((acc, p) => acc + (p.esicEmployee + p.esicEmployer), 0);
    const totalTDS = activePayslips.reduce((acc, p) => acc + p.tds192, 0);
    const totalPT = activePayslips.reduce((acc, p) => acc + p.professionalTax, 0);

    const run: PayrollRun = {
      id: `run-${selectedMonth.toLowerCase().replace(' ', '-')}-${selectedYear}`,
      companyId: company.id,
      month: selectedMonth,
      year: selectedYear,
      generatedAt: new Date().toISOString(),
      totalEmployees: employees.length,
      totalGrossPay: totalGross,
      totalDeductions,
      totalNetPay,
      totalEPFContribution: totalEPF,
      totalESICContribution: totalESIC,
      totalTDSWithheld: totalTDS,
      totalPTWithheld: totalPT,
      status: 'Approved',
      payslips: activePayslips
    };

    setPayrollRuns([run, ...payrollRuns.filter((r) => r.id !== run.id)]);
    if (onPostSalaryJournalToLedger) {
      onPostSalaryJournalToLedger(run);
    }
    setPunchSuccessMsg(`Payroll Run for ${selectedMonth} ${selectedYear} finalized! Generated ${activePayslips.length} Payslips.`);
    setTimeout(() => setPunchSuccessMsg(null), 4000);
  };

  // Add Employee Submission
  const handleCreateEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmpData.name || !newEmpData.pan) return;

    const emp: Employee = {
      id: `emp-${Date.now()}`,
      companyId: company.id,
      empCode: newEmpData.empCode || `APX-00${employees.length + 1}`,
      name: newEmpData.name || '',
      email: newEmpData.email || '',
      phone: newEmpData.phone || '',
      designation: newEmpData.designation || 'Staff',
      department: newEmpData.department || 'Engineering',
      pan: newEmpData.pan.toUpperCase(),
      aadhaar: newEmpData.aadhaar || '',
      uan: newEmpData.uan || '',
      esicNumber: newEmpData.esicNumber || '',
      joiningDate: newEmpData.joiningDate || new Date().toISOString().split('T')[0],
      bankAccount: newEmpData.bankAccount || '',
      bankIfsc: (newEmpData.bankIfsc || '').toUpperCase(),
      bankName: newEmpData.bankName || 'HDFC Bank Ltd',
      basicMonthly: Number(newEmpData.basicMonthly) || 30000,
      hraMonthly: Number(newEmpData.hraMonthly) || 15000,
      daMonthly: Number(newEmpData.daMonthly) || 0,
      specialAllowanceMonthly: Number(newEmpData.specialAllowanceMonthly) || 10000,
      conveyanceMonthly: Number(newEmpData.conveyanceMonthly) || 2000,
      otherAllowanceMonthly: Number(newEmpData.otherAllowanceMonthly) || 1000,
      ptMonthly: Number(newEmpData.ptMonthly) || 200,
      pfDeductionOpted: Boolean(newEmpData.pfDeductionOpted),
      esiEligible: Boolean(newEmpData.esiEligible),
      taxRegime: newEmpData.taxRegime || 'New',
      tdsMonthlyEstimated: Number(newEmpData.tdsMonthlyEstimated) || 0,
      status: 'Active'
    };

    onAddEmployee(emp);
    setIsAddEmpModalOpen(false);
    setPunchSuccessMsg(`Employee ${emp.name} added to payroll roster.`);
    setTimeout(() => setPunchSuccessMsg(null), 4000);
  };

  // Filtered employees
  const filteredEmployees = employees.filter((e) => {
    const matchesSearch =
      e.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.empCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.pan.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = selectedDept === 'All' || e.department === selectedDept;
    return matchesSearch && matchesDept;
  });

  const departments = ['All', 'Engineering', 'Finance & Accounts', 'Taxation', 'Sales & Marketing', 'Operations', 'Human Resources'];

  // Summary Metrics
  const totalMonthlyGross = employees.reduce(
    (acc, e) =>
      acc + (e.basicMonthly + e.hraMonthly + e.daMonthly + e.specialAllowanceMonthly + e.conveyanceMonthly + e.otherAllowanceMonthly),
    0
  );
  const totalNetTakeHome = activePayslips.reduce((acc, p) => acc + p.netPayable, 0);
  const totalEPFMonth = activePayslips.reduce((acc, p) => acc + p.epfEmployee + p.epfEmployer, 0);
  const totalTDS192Month = activePayslips.reduce((acc, p) => acc + p.tds192, 0);

  return (
    <div className="space-y-5 animate-in fade-in duration-200" id="payroll-module-container">
      
      {/* Top Banner & Summary Cards */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                AY 2026-27 COMPLIANT
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> REAL-TIME ATTENDANCE ACTIVE
              </span>
            </div>
            <h2 className="text-xl font-extrabold tracking-tight">Statutory Indian Payroll & Live Attendance</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Automated EPF (12%), ESIC (0.75%/3.25%), Professional Tax (PT), Section 192 TDS Withholding, and Biometric / PWA GPS Timeclock.
            </p>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleBulkMarkPresent}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 text-xs font-semibold transition"
            >
              <Fingerprint className="w-3.5 h-3.5 text-indigo-400" />
              <span>Bulk Punch Today</span>
            </button>

            <button
              onClick={() => exportPayrollRegisterCSV(activePayslips, selectedMonth, selectedYear, company)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold transition shadow-xs"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Export Payroll CSV</span>
            </button>

            <button
              onClick={() => setIsAddEmpModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-lg shadow-indigo-600/30"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Employee</span>
            </button>
          </div>
        </div>

        {/* Live Notification Banner */}
        {punchSuccessMsg && (
          <div className="mt-4 p-3 bg-emerald-950/80 border border-emerald-800 rounded-xl text-xs text-emerald-200 flex items-center justify-between animate-in slide-in-from-top-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{punchSuccessMsg}</span>
            </div>
            <button onClick={() => setPunchSuccessMsg(null)} className="text-emerald-400 hover:text-white text-xs">✕</button>
          </div>
        )}

        {/* Metric Counter Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          <div className="bg-slate-850/80 border border-slate-800 p-3 rounded-xl">
            <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Active Employees</div>
            <div className="text-lg font-bold text-white mt-0.5">{employees.length} Staff</div>
            <div className="text-[10px] text-emerald-400 mt-0.5">100% KYC & PAN Linked</div>
          </div>

          <div className="bg-slate-850/80 border border-slate-800 p-3 rounded-xl">
            <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Monthly Gross CTC</div>
            <div className="text-lg font-bold text-white mt-0.5">₹{totalMonthlyGross.toLocaleString('en-IN')}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Includes HRA, DA & Allowances</div>
          </div>

          <div className="bg-slate-850/80 border border-slate-800 p-3 rounded-xl">
            <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Net Salary Payout</div>
            <div className="text-lg font-bold text-emerald-400 mt-0.5">₹{totalNetTakeHome.toLocaleString('en-IN')}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Post EPF, ESIC, PT & TDS</div>
          </div>

          <div className="bg-slate-850/80 border border-slate-800 p-3 rounded-xl">
            <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Statutory Withholdings</div>
            <div className="text-lg font-bold text-indigo-300 mt-0.5">₹{(totalEPFMonth + totalTDS192Month).toLocaleString('en-IN')}</div>
            <div className="text-[10px] text-indigo-400 mt-0.5">EPF: ₹{totalEPFMonth.toLocaleString('en-IN')} | TDS: ₹{totalTDS192Month.toLocaleString('en-IN')}</div>
          </div>
        </div>
      </div>

      {/* Sub Navigation Strip */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          onClick={() => setActiveSubTab('attendance')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeSubTab === 'attendance'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-850 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Real-Time Attendance & Punches</span>
        </button>

        <button
          onClick={() => setActiveSubTab('payroll')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeSubTab === 'payroll'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-850 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
          }`}
        >
          <DollarSign className="w-3.5 h-3.5" />
          <span>Monthly Payroll Run & CTC</span>
        </button>

        <button
          onClick={() => setActiveSubTab('payslips')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeSubTab === 'payslips'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-850 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Employee Salary Slips ({activePayslips.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('employees')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeSubTab === 'employees'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-850 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Employee Directory ({employees.length})</span>
        </button>
      </div>

      {/* --- SUBTAB 1: REAL-TIME ATTENDANCE & PUNCHES --- */}
      {activeSubTab === 'attendance' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          
          {/* Left: Live Timeclock Punch Terminal */}
          <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">Live Timeclock Punch Terminal</h3>
                  <div className="text-[10px] text-slate-500">PWA & Biometric Sync Active</div>
                </div>
              </div>

              {/* Digital Real-Time Clock */}
              <div className="text-right font-mono">
                <div className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                  {currentTime.toLocaleTimeString()}
                </div>
                <div className="text-[9px] text-slate-400">
                  {currentTime.toLocaleDateString(undefined, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
                </div>
              </div>
            </div>

            {/* Punch Form */}
            <form onSubmit={handleLivePunch} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Select Employee
                </label>
                <select
                  value={selectedEmpForPunch}
                  onChange={(e) => setSelectedEmpForPunch(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.empCode}) - {emp.department}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Punch Status
                  </label>
                  <select
                    value={punchStatus}
                    onChange={(e) => setPunchStatus(e.target.value as AttendanceStatus)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="Present">Present (In Office)</option>
                    <option value="Work From Home">Work From Home (WFH)</option>
                    <option value="Half-Day">Half-Day</option>
                    <option value="On Leave">On Approved Leave</option>
                    <option value="Absent">Absent (Loss of Pay)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Punch Method
                  </label>
                  <select
                    value={punchMethod}
                    onChange={(e) => setPunchMethod(e.target.value as PunchMethod)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="Web PWA">Web PWA (Desktop/Tablet)</option>
                    <option value="Biometric Device">Biometric ZKTeco/eSSL</option>
                    <option value="Mobile GPS">Mobile App GPS Punch</option>
                    <option value="Manual CA Entry">Manual CA Entry</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Location / IP Geotag
                </label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={punchLocation}
                    onChange={(e) => setPunchLocation(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Remarks / Task Summary (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. GST Audit visit / Routine engineering sprint"
                  value={punchRemarks}
                  onChange={(e) => setPunchRemarks(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <button
                type="submit"
                disabled={isPunching}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition"
              >
                <Fingerprint className="w-4 h-4" />
                <span>{isPunching ? 'Verifying & Recording...' : 'Record Instant Punch Now'}</span>
              </button>
            </form>
          </div>

          {/* Right: Live Attendance Records Stream */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">Live Attendance Stream & Biometric Logs</h3>
                <div className="text-[10px] text-slate-500">Real-time synchronized punch logs for {company.name}</div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg">
                  {attendanceRecords.length} Punches Logged
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-900/50">
                    <th className="py-2.5 px-3">Employee</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Punch In</th>
                    <th className="py-2.5 px-3">Punch Out</th>
                    <th className="py-2.5 px-3">Hours</th>
                    <th className="py-2.5 px-3">Method & Location</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-medium">
                  {attendanceRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900 dark:text-white">{rec.employeeName}</div>
                        <div className="text-[10px] text-slate-400">{rec.empCode} • {rec.department}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          rec.status === 'Present'
                            ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : rec.status === 'Work From Home'
                            ? 'bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                            : rec.status === 'Half-Day'
                            ? 'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                            : 'bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                        }`}>
                          {rec.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-300">
                        {rec.punchInTime || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-300">
                        {rec.punchOutTime || 'Active (In)'}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {rec.workHours ? `${rec.workHours} hrs` : 'In Progress'}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-[11px] text-slate-700 dark:text-slate-300 flex items-center gap-1">
                          <span className="font-semibold">{rec.punchMethod}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[180px]">{rec.location}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* --- SUBTAB 2: MONTHLY PAYROLL RUN & CTC --- */}
      {activeSubTab === 'payroll' && (
        <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Monthly Statutory Payroll Register (Indian Slabs)</h3>
              <p className="text-xs text-slate-500">
                Calculated based on real-time attendance, EPF 12%, ESIC 0.75%, PT, and Section 192 TDS Withholding.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                <option value="August 2026">August 2026</option>
                <option value="July 2026">July 2026</option>
                <option value="June 2026">June 2026</option>
                <option value="May 2026">May 2026</option>
              </select>

              <button
                onClick={handleRunPayroll}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-xs"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Finalize Payroll Run</span>
              </button>
            </div>
          </div>

          {/* Payroll Register Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-900/50">
                  <th className="py-3 px-3">Employee</th>
                  <th className="py-3 px-3">Days (Paid/LOP)</th>
                  <th className="py-3 px-3 text-right">Basic + DA</th>
                  <th className="py-3 px-3 text-right">HRA & Allowances</th>
                  <th className="py-3 px-3 text-right font-bold text-slate-800 dark:text-slate-200">Gross Earnings</th>
                  <th className="py-3 px-3 text-right text-rose-500">EPF (12%)</th>
                  <th className="py-3 px-3 text-right text-rose-500">ESIC & PT</th>
                  <th className="py-3 px-3 text-right text-rose-500">TDS 192</th>
                  <th className="py-3 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">Net Take-Home</th>
                  <th className="py-3 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-medium">
                {activePayslips.map((ps) => (
                  <tr key={ps.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900 dark:text-white">{ps.employeeName}</div>
                      <div className="text-[10px] text-slate-400">{ps.empCode} • {ps.designation}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">{ps.paidDays}</span>
                      <span className="text-slate-400"> / {ps.lossOfPayDays > 0 ? `${ps.lossOfPayDays} LOP` : '0 LOP'}</span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono">
                      ₹{(ps.basicSalary + ps.da).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono">
                      ₹{(ps.hra + ps.specialAllowance + ps.conveyance + ps.otherAllowances).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                      ₹{ps.grossEarnings.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-rose-600 dark:text-rose-400">
                      ₹{ps.epfEmployee.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-rose-600 dark:text-rose-400">
                      ₹{(ps.esicEmployee + ps.professionalTax).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-rose-600 dark:text-rose-400">
                      ₹{ps.tds192.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                      ₹{ps.netPayable.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        onClick={() => exportPayslipPDF(ps, company)}
                        title="Download Indian Salary Slip PDF"
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 rounded-lg text-[10px] font-bold border border-indigo-200 dark:border-indigo-800 transition"
                      >
                        <FileDown className="w-3 h-3" />
                        <span>Payslip</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 dark:bg-slate-900 font-bold border-t-2 border-slate-200 dark:border-slate-800">
                  <td className="py-3 px-3" colSpan={4}>TOTAL MONTHLY PAYROLL OBLIGATION</td>
                  <td className="py-3 px-3 text-right font-mono">₹{activePayslips.reduce((a, p) => a + p.grossEarnings, 0).toLocaleString('en-IN')}</td>
                  <td className="py-3 px-3 text-right font-mono text-rose-600">₹{activePayslips.reduce((a, p) => a + p.epfEmployee, 0).toLocaleString('en-IN')}</td>
                  <td className="py-3 px-3 text-right font-mono text-rose-600">₹{activePayslips.reduce((a, p) => a + p.esicEmployee + p.professionalTax, 0).toLocaleString('en-IN')}</td>
                  <td className="py-3 px-3 text-right font-mono text-rose-600">₹{activePayslips.reduce((a, p) => a + p.tds192, 0).toLocaleString('en-IN')}</td>
                  <td className="py-3 px-3 text-right font-mono text-emerald-600 text-sm">₹{activePayslips.reduce((a, p) => a + p.netPayable, 0).toLocaleString('en-IN')}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* --- SUBTAB 3: EMPLOYEE SALARY SLIPS --- */}
      {activeSubTab === 'payslips' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activePayslips.map((ps) => (
              <div
                key={ps.id}
                className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3 hover:border-indigo-500/50 transition"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm">{ps.employeeName}</h4>
                    <p className="text-xs text-slate-400">{ps.empCode} • {ps.designation}</p>
                    <p className="text-[10px] text-slate-500 font-mono mt-0.5">PAN: {ps.pan} | UAN: {ps.uan || 'N/A'}</p>
                  </div>
                  <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold rounded-full border border-emerald-200 dark:border-emerald-800">
                    {ps.paymentStatus}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl space-y-1.5 text-xs font-mono">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Gross Earnings:</span>
                    <span className="font-bold text-slate-900 dark:text-white">₹{ps.grossEarnings.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-rose-600 dark:text-rose-400">
                    <span>Total Deductions:</span>
                    <span>- ₹{ps.totalDeductions.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="border-t border-slate-200 dark:border-slate-800 pt-1.5 flex justify-between font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                    <span>Net Take-Home:</span>
                    <span>₹{ps.netPayable.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => exportPayslipPDF(ps, company)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-xs transition"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>Download PDF Payslip</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- SUBTAB 4: EMPLOYEE DIRECTORY --- */}
      {activeSubTab === 'employees' && (
        <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Search staff by name, code or PAN..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 w-64"
              />
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <button
              onClick={() => setIsAddEmpModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Employee</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-900/50">
                  <th className="py-3 px-3">Employee Name</th>
                  <th className="py-3 px-3">Designation / Dept</th>
                  <th className="py-3 px-3">PAN & UAN</th>
                  <th className="py-3 px-3">Bank Account & IFSC</th>
                  <th className="py-3 px-3 text-right">Monthly Gross CTC</th>
                  <th className="py-3 px-3">Regime & PF</th>
                  <th className="py-3 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                {filteredEmployees.map((emp) => {
                  const gross =
                    emp.basicMonthly +
                    emp.hraMonthly +
                    emp.daMonthly +
                    emp.specialAllowanceMonthly +
                    emp.conveyanceMonthly +
                    emp.otherAllowanceMonthly;
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900 dark:text-white">{emp.name}</div>
                        <div className="text-[10px] text-slate-400">{emp.empCode} • {emp.email}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-800 dark:text-slate-200 font-semibold">{emp.designation}</div>
                        <div className="text-[10px] text-slate-400">{emp.department}</div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px]">
                        <div>PAN: {emp.pan}</div>
                        <div className="text-slate-400 text-[10px]">UAN: {emp.uan || 'N/A'}</div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px]">
                        <div>{emp.bankAccount}</div>
                        <div className="text-slate-400 text-[10px]">{emp.bankIfsc} ({emp.bankName})</div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        ₹{gross.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold rounded">
                            {emp.taxRegime} Regime
                          </span>
                          {emp.pfDeductionOpted && (
                            <span className="px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold rounded">
                              EPF 12%
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] font-bold rounded-full">
                          {emp.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Employee Modal */}
      {isAddEmpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden text-slate-100 divide-y divide-slate-800 max-h-[90vh] flex flex-col">
            <div className="p-4 bg-slate-950 flex items-center justify-between">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-400" />
                Add Employee to Indian Statutory Payroll
              </h3>
              <button onClick={() => setIsAddEmpModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleCreateEmployee} className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Employee Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Vikramaditya Joshi"
                    value={newEmpData.name}
                    onChange={(e) => setNewEmpData({ ...newEmpData, name: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Employee Code *</label>
                  <input
                    type="text"
                    required
                    value={newEmpData.empCode}
                    onChange={(e) => setNewEmpData({ ...newEmpData, empCode: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Department</label>
                  <select
                    value={newEmpData.department}
                    onChange={(e) => setNewEmpData({ ...newEmpData, department: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                  >
                    <option value="Engineering">Engineering</option>
                    <option value="Finance & Accounts">Finance & Accounts</option>
                    <option value="Taxation">Taxation</option>
                    <option value="Operations">Operations</option>
                    <option value="Human Resources">Human Resources</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Designation</label>
                  <input
                    type="text"
                    placeholder="e.g. Tax Associate"
                    value={newEmpData.designation}
                    onChange={(e) => setNewEmpData({ ...newEmpData, designation: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Permanent PAN *</label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    placeholder="ABCDE1234F"
                    value={newEmpData.pan}
                    onChange={(e) => setNewEmpData({ ...newEmpData, pan: e.target.value.toUpperCase() })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">EPFO UAN Number</label>
                  <input
                    type="text"
                    placeholder="12 digit UAN"
                    value={newEmpData.uan}
                    onChange={(e) => setNewEmpData({ ...newEmpData, uan: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Bank Account Number</label>
                  <input
                    type="text"
                    placeholder="Account No"
                    value={newEmpData.bankAccount}
                    onChange={(e) => setNewEmpData({ ...newEmpData, bankAccount: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Bank IFSC Code</label>
                  <input
                    type="text"
                    placeholder="HDFC0000123"
                    value={newEmpData.bankIfsc}
                    onChange={(e) => setNewEmpData({ ...newEmpData, bankIfsc: e.target.value.toUpperCase() })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono uppercase"
                  />
                </div>
              </div>

              {/* Salary Structure Box */}
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                <div className="text-[11px] font-bold text-indigo-400 uppercase tracking-wider">
                  Monthly CTC Structure (INR)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-slate-400 text-[10px]">Basic Salary</label>
                    <input
                      type="number"
                      value={newEmpData.basicMonthly}
                      onChange={(e) => setNewEmpData({ ...newEmpData, basicMonthly: Number(e.target.value) })}
                      className="w-full bg-slate-800 border border-slate-700 rounded p-1.5 text-xs text-slate-100 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 text-[10px]">HRA (House Rent)</label>
                    <input
                      type="number"
                      value={newEmpData.hraMonthly}
                      onChange={(e) => setNewEmpData({ ...newEmpData, hraMonthly: Number(e.target.value) })}
                      className="w-full bg-slate-800 border border-slate-700 rounded p-1.5 text-xs text-slate-100 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 text-[10px]">Special Allowance</label>
                    <input
                      type="number"
                      value={newEmpData.specialAllowanceMonthly}
                      onChange={(e) => setNewEmpData({ ...newEmpData, specialAllowanceMonthly: Number(e.target.value) })}
                      className="w-full bg-slate-800 border border-slate-700 rounded p-1.5 text-xs text-slate-100 font-mono"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-4 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={newEmpData.pfDeductionOpted}
                      onChange={(e) => setNewEmpData({ ...newEmpData, pfDeductionOpted: e.target.checked })}
                      className="rounded border-slate-700 text-indigo-600 focus:ring-0"
                    />
                    <span>Deduct EPF (12% on Basic)</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={newEmpData.esiEligible}
                      onChange={(e) => setNewEmpData({ ...newEmpData, esiEligible: e.target.checked })}
                      className="rounded border-slate-700 text-indigo-600 focus:ring-0"
                    />
                    <span>ESIC Applicable (Gross &le; 21k)</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddEmpModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg shadow-indigo-600/30"
                >
                  Add Employee
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
