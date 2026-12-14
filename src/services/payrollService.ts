import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Employee, AttendanceRecord, Payslip, PayrollRun, ClientCompany } from '../types';

/**
 * Calculates Indian Statutory Monthly Payroll for an employee based on attendance
 */
export function calculateEmployeeSalary(
  employee: Employee,
  month: string,
  year: number,
  attendanceRecords: AttendanceRecord[],
  totalMonthDays: number = 30
): Payslip {
  // Filter attendance for this employee in the given month/year
  const empAttendance = attendanceRecords.filter(
    (a) => a.employeeId === employee.id
  );

  let presentDays = 0;
  let wfhDays = 0;
  let paidLeaveDays = 0;
  let lossOfPayDays = 0;
  let overtimeHours = 0;

  empAttendance.forEach((rec) => {
    if (rec.status === 'Present') presentDays += 1;
    else if (rec.status === 'Work From Home') {
      presentDays += 1;
      wfhDays += 1;
    } else if (rec.status === 'Half-Day') {
      presentDays += 0.5;
      lossOfPayDays += 0.5;
    } else if (rec.status === 'On Leave') {
      paidLeaveDays += 1;
    } else if (rec.status === 'Absent') {
      lossOfPayDays += 1;
    }
    if (rec.overtimeHours) overtimeHours += rec.overtimeHours;
  });

  // If no attendance records logged yet, assume full attendance by default
  if (empAttendance.length === 0) {
    presentDays = totalMonthDays - 4; // 4 Sundays
    paidLeaveDays = 0;
    lossOfPayDays = 0;
  }

  const paidDays = totalMonthDays - lossOfPayDays;
  const standardGross =
    employee.basicMonthly +
    employee.hraMonthly +
    employee.daMonthly +
    employee.specialAllowanceMonthly +
    employee.conveyanceMonthly +
    employee.otherAllowanceMonthly;

  // Loss of Pay (LOP) deduction
  const perDayGross = standardGross / totalMonthDays;
  const lossOfPayDeduction = Math.round(lossOfPayDays * perDayGross);

  // Overtime pay (rate per hour = gross / (30 * 8))
  const hourlyRate = standardGross / (totalMonthDays * 8);
  const overtimePay = Math.round(overtimeHours * hourlyRate * 1.5); // 1.5x standard overtime

  const basicSalary = Math.round(employee.basicMonthly - (lossOfPayDays * (employee.basicMonthly / totalMonthDays)));
  const hra = Math.round(employee.hraMonthly - (lossOfPayDays * (employee.hraMonthly / totalMonthDays)));
  const da = Math.round(employee.daMonthly - (lossOfPayDays * (employee.daMonthly / totalMonthDays)));
  const specialAllowance = Math.round(employee.specialAllowanceMonthly - (lossOfPayDays * (employee.specialAllowanceMonthly / totalMonthDays)));
  const conveyance = employee.conveyanceMonthly;
  const otherAllowances = employee.otherAllowanceMonthly;

  const grossEarnings = basicSalary + hra + da + specialAllowance + conveyance + otherAllowances + overtimePay;

  // EPF Employee Share (12% of Basic + DA)
  let epfEmployee = 0;
  let epfEmployer = 0;
  if (employee.pfDeductionOpted) {
    const pfWage = Math.min(basicSalary + da, 15000); // statutory ₹15,000 wage ceiling
    epfEmployee = Math.round(pfWage * 0.12);
    // Employer: 3.67% EPF + 8.33% EPS (capped at 1,250)
    const epsEmployer = Math.min(Math.round(pfWage * 0.0833), 1250);
    const epfOnlyEmployer = epfEmployee - epsEmployer;
    epfEmployer = epfOnlyEmployer + epsEmployer;
  }

  // ESIC Employee (0.75%) & Employer (3.25%) if standard monthly gross <= ₹21,000
  let esicEmployee = 0;
  let esicEmployer = 0;
  if (employee.esiEligible && standardGross <= 21000) {
    esicEmployee = Math.ceil(grossEarnings * 0.0075);
    esicEmployer = Math.ceil(grossEarnings * 0.0325);
  }

  // Professional Tax (PT) - Standard Indian State Slab
  const professionalTax = employee.ptMonthly || (grossEarnings > 15000 ? 200 : 0);

  // TDS under Section 192
  const tds192 = employee.tdsMonthlyEstimated || 0;

  const otherDeductions = 0;
  const totalDeductions = epfEmployee + esicEmployee + professionalTax + tds192 + otherDeductions;
  const netPayable = Math.max(0, grossEarnings - totalDeductions);

  return {
    id: `ps-${employee.id}-${month.toLowerCase().replace(' ', '-')}-${year}`,
    payrollRunId: `run-${month.toLowerCase().replace(' ', '-')}-${year}`,
    companyId: employee.companyId,
    employeeId: employee.id,
    employeeName: employee.name,
    empCode: employee.empCode,
    designation: employee.designation,
    department: employee.department,
    pan: employee.pan,
    uan: employee.uan,
    bankAccount: employee.bankAccount,
    bankIfsc: employee.bankIfsc,
    month,
    monthIndex: new Date(`${month} 1, ${year}`).getMonth(),
    year,
    totalCalendarDays: totalMonthDays,
    paidDays,
    presentDays,
    wfhDays,
    paidLeaveDays,
    lossOfPayDays,
    basicSalary,
    hra,
    da,
    specialAllowance,
    conveyance,
    otherAllowances,
    overtimePay,
    grossEarnings,
    epfEmployee,
    esicEmployee,
    professionalTax,
    tds192,
    lossOfPayDeduction,
    otherDeductions,
    totalDeductions,
    netPayable,
    epfEmployer,
    esicEmployer,
    paymentMode: 'Bank Transfer (NEFT/RTGS)',
    paymentStatus: 'Processed'
  };
}

/**
 * Generate PDF Salary Slip for Indian Employee
 */
export function exportPayslipPDF(payslip: Payslip, company: ClientCompany) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Header Box
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 210, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(company.name.toUpperCase(), 14, 12);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`${company.address || ''} • GSTIN: ${company.gstin} • TAN: ${company.tan}`, 14, 18);
  doc.text(`PAYSLIP FOR THE MONTH OF ${payslip.month.toUpperCase()} ${payslip.year}`, 14, 25);

  // Employee Information Grid
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 36, 182, 38, 2, 2, 'FD');

  doc.setTextColor(51, 65, 85);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');

  // Left Column
  doc.text('Employee Name:', 18, 43);
  doc.setFont('helvetica', 'normal');
  doc.text(payslip.employeeName, 52, 43);

  doc.setFont('helvetica', 'bold');
  doc.text('Employee Code:', 18, 50);
  doc.setFont('helvetica', 'normal');
  doc.text(payslip.empCode, 52, 50);

  doc.setFont('helvetica', 'bold');
  doc.text('Designation:', 18, 57);
  doc.setFont('helvetica', 'normal');
  doc.text(payslip.designation, 52, 57);

  doc.setFont('helvetica', 'bold');
  doc.text('Department:', 18, 64);
  doc.setFont('helvetica', 'normal');
  doc.text(payslip.department, 52, 64);

  // Right Column
  doc.setFont('helvetica', 'bold');
  doc.text('PAN Number:', 110, 43);
  doc.setFont('helvetica', 'normal');
  doc.text(payslip.pan, 142, 43);

  doc.setFont('helvetica', 'bold');
  doc.text('EPFO UAN:', 110, 50);
  doc.setFont('helvetica', 'normal');
  doc.text(payslip.uan || 'N/A', 142, 50);

  doc.setFont('helvetica', 'bold');
  doc.text('Bank Account:', 110, 57);
  doc.setFont('helvetica', 'normal');
  doc.text(payslip.bankAccount, 142, 57);

  doc.setFont('helvetica', 'bold');
  doc.text('Bank IFSC:', 110, 64);
  doc.setFont('helvetica', 'normal');
  doc.text(payslip.bankIfsc, 142, 64);

  // Attendance Summary Strip
  doc.setFillColor(238, 242, 255);
  doc.roundedRect(14, 78, 182, 14, 2, 2, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(67, 56, 202);
  doc.text(
    `Total Calendar Days: ${payslip.totalCalendarDays}   |   Paid Days: ${payslip.paidDays}   |   Present: ${payslip.presentDays}   |   WFH: ${payslip.wfhDays}   |   Loss of Pay (LOP): ${payslip.lossOfPayDays} Days`,
    18,
    87
  );

  // Salary Table (Earnings vs Deductions)
  const earningsData = [
    ['Basic Salary', `INR ${payslip.basicSalary.toLocaleString('en-IN')}`],
    ['House Rent Allowance (HRA)', `INR ${payslip.hra.toLocaleString('en-IN')}`],
    ['Dearness Allowance (DA)', `INR ${payslip.da.toLocaleString('en-IN')}`],
    ['Special Allowance', `INR ${payslip.specialAllowance.toLocaleString('en-IN')}`],
    ['Conveyance Allowance', `INR ${payslip.conveyance.toLocaleString('en-IN')}`],
    ['Overtime / Other Allowances', `INR ${(payslip.otherAllowances + payslip.overtimePay).toLocaleString('en-IN')}`],
    ['Total Gross Earnings', `INR ${payslip.grossEarnings.toLocaleString('en-IN')}`]
  ];

  const deductionsData = [
    ['Provident Fund (EPF 12%)', `INR ${payslip.epfEmployee.toLocaleString('en-IN')}`],
    ['ESIC (Employee Share 0.75%)', `INR ${payslip.esicEmployee.toLocaleString('en-IN')}`],
    ['Professional Tax (PT)', `INR ${payslip.professionalTax.toLocaleString('en-IN')}`],
    ['TDS on Salary (u/s 192)', `INR ${payslip.tds192.toLocaleString('en-IN')}`],
    ['Loss of Pay Deduction', `INR ${payslip.lossOfPayDeduction.toLocaleString('en-IN')}`],
    ['Other Statutory Deductions', `INR ${payslip.otherDeductions.toLocaleString('en-IN')}`],
    ['Total Deductions', `INR ${payslip.totalDeductions.toLocaleString('en-IN')}`]
  ];

  const tableRows = [];
  for (let i = 0; i < earningsData.length; i++) {
    tableRows.push([
      earningsData[i][0],
      earningsData[i][1],
      deductionsData[i][0],
      deductionsData[i][1]
    ]);
  }

  autoTable(doc, {
    startY: 96,
    head: [['EARNINGS', 'AMOUNT (INR)', 'DEDUCTIONS', 'AMOUNT (INR)']],
    body: tableRows,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
    styles: { fontSize: 8, cellPadding: 3, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'normal' },
      1: { halign: 'right', fontStyle: 'bold' },
      2: { fontStyle: 'normal' },
      3: { halign: 'right', fontStyle: 'bold' }
    }
  });

  const finalY = (doc as any).lastAutoTable.finalY || 180;

  // Net Pay Callout
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(34, 197, 94);
  doc.roundedRect(14, finalY + 6, 182, 22, 2, 2, 'FD');

  doc.setTextColor(22, 101, 52);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`NET TAKE-HOME PAY: INR ${payslip.netPayable.toLocaleString('en-IN')}`, 18, finalY + 16);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Disbursement via: ${payslip.paymentMode} | Status: ${payslip.paymentStatus.toUpperCase()}`, 18, finalY + 23);

  // Employer Contribution note
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `* Employer Statutory Contributions (CTC Side): Employer EPF: INR ${payslip.epfEmployer.toLocaleString('en-IN')} | Employer ESIC: INR ${payslip.esicEmployer.toLocaleString('en-IN')}`,
    14,
    finalY + 34
  );

  // Signatures
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Employee Signature', 18, finalY + 54);
  doc.text('Authorized Signatory / For ' + company.name, 120, finalY + 54);
  doc.setDrawColor(203, 213, 225);
  doc.line(18, finalY + 50, 60, finalY + 50);
  doc.line(120, finalY + 50, 190, finalY + 50);

  doc.save(`Payslip_${payslip.empCode}_${payslip.month}_${payslip.year}.pdf`);
}

/**
 * Export Payroll Register to CSV
 */
export function exportPayrollRegisterCSV(payslips: Payslip[], month: string, year: number, company: ClientCompany) {
  const headers = [
    'Emp Code',
    'Employee Name',
    'Designation',
    'Department',
    'PAN',
    'UAN',
    'Bank A/c',
    'Bank IFSC',
    'Paid Days',
    'LOP Days',
    'Basic',
    'HRA',
    'DA',
    'Special Allowance',
    'Gross Earnings',
    'EPF (12%)',
    'ESIC (0.75%)',
    'PT',
    'TDS (Sec 192)',
    'Total Deductions',
    'Net Pay',
    'Employer EPF',
    'Employer ESIC'
  ];

  const rows = payslips.map((p) => [
    `"${p.empCode}"`,
    `"${p.employeeName}"`,
    `"${p.designation}"`,
    `"${p.department}"`,
    `"${p.pan}"`,
    `"${p.uan}"`,
    `"${p.bankAccount}"`,
    `"${p.bankIfsc}"`,
    p.paidDays,
    p.lossOfPayDays,
    p.basicSalary,
    p.hra,
    p.da,
    p.specialAllowance,
    p.grossEarnings,
    p.epfEmployee,
    p.esicEmployee,
    p.professionalTax,
    p.tds192,
    p.totalDeductions,
    p.netPayable,
    p.epfEmployer,
    p.esicEmployer
  ]);

  const csvContent = [
    `"Company: ${company.name}"`,
    `"Payroll Register for ${month} ${year}"`,
    `"Generated on ${new Date().toLocaleDateString()}"`,
    '',
    headers.join(','),
    ...rows.map((r) => r.join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `Payroll_Register_${company.name.replace(/\s+/g, '_')}_${month}_${year}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
