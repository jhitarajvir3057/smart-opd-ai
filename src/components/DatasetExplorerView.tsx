import React, { useMemo, useRef, useState } from 'react';
import { Upload, Download, RotateCcw, Search, ArrowUpDown, FileSpreadsheet } from 'lucide-react';
import type { OpdVisit } from '../types/opd';

interface DatasetExplorerViewProps {
  visits: OpdVisit[];
  datasetLabel: string;
  isCustomDataset: boolean;
  uploadError: string | null;
  onUploadCsv: (csvText: string, fileName: string) => void;
  onResetDefault: () => void;
}

type SortKey =
  | 'visitId'
  | 'arrivalTime'
  | 'registrationWaitMin'
  | 'consultationWaitMin'
  | 'totalTatMin'
  | 'satisfactionScore';

const PAGE_SIZE = 25;

export const DatasetExplorerView: React.FC<DatasetExplorerViewProps> = ({
  visits,
  datasetLabel,
  isCustomDataset,
  uploadError,
  onUploadCsv,
  onResetDefault,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('All');
  const [sortKey, setSortKey] = useState<SortKey>('consultationWaitMin');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const departments = useMemo(
    () => ['All', ...Array.from(new Set(visits.map((v) => v.department))).sort()],
    [visits]
  );

  const dates = useMemo(
    () => ['All', ...Array.from(new Set(visits.map((v) => v.visitDate))).sort()],
    [visits]
  );

  const filteredVisits = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = visits.filter((v) => {
      if (deptFilter !== 'All' && v.department !== deptFilter) return false;
      if (typeFilter !== 'All' && v.visitType !== typeFilter) return false;
      if (dateFilter !== 'All' && v.visitDate !== dateFilter) return false;
      if (
        q &&
        !v.visitId.toLowerCase().includes(q) &&
        !v.department.toLowerCase().includes(q) &&
        !v.appointmentStatus.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });

    return list;
  }, [visits, searchTerm, deptFilter, typeFilter, dateFilter, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredVisits.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedVisits = filteredVisits.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
    setPage(1);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadCsv(reader.result, file.name);
        setPage(1);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportFiltered = () => {
    const headers = [
      'Visit_ID',
      'Visit_Date',
      'Department',
      'Visit_Type',
      'Appointment_Time',
      'Arrival_Time',
      'Registration_Start',
      'Registration_End',
      'Consultation_Start',
      'Consultation_End',
      'Exit_Time',
      'Registration_Wait_Min',
      'Registration_Process_Min',
      'Consultation_Wait_Min',
      'Consultation_Duration_Min',
      'Total_TAT_Min',
      'Satisfaction_Score',
      'Appointment_Status',
    ];
    const rows = filteredVisits.map((v) =>
      [
        v.visitId,
        v.visitDate,
        v.department,
        v.visitType,
        v.appointmentTime,
        v.arrivalTime,
        v.registrationStart,
        v.registrationEnd,
        v.consultationStart,
        v.consultationEnd,
        v.exitTime,
        v.registrationWaitMin,
        v.registrationProcessMin,
        v.consultationWaitMin,
        v.consultationDurationMin,
        v.totalTatMin,
        v.satisfactionScore,
        v.appointmentStatus,
      ].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SmartOPD_Filtered_${filteredVisits.length}_Visits.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Dataset Source & Upload Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3">
          <FileSpreadsheet className="w-5 h-5 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">Active OPD Visit Dataset</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {datasetLabel} ·{' '}
              <span className="font-mono tabular-nums">{visits.length} total records</span> ·
              Uploading a new CSV dynamically updates all charts and SmartOPD AI analysis
            </p>
            {uploadError && (
              <p className="mt-2 text-xs font-medium text-red-700">{uploadError}</p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Upload OPD CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportFiltered}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Filtered CSV</span>
          </button>
          {isCustomDataset && (
            <button
              type="button"
              onClick={onResetDefault}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restore Default 500 Visits</span>
            </button>
          )}
        </div>
      </section>

      {/* Filter Controls */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Search by Visit ID, department, or status..."
              aria-label="Search OPD visits"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by department"
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d === 'All' ? 'All Departments' : d}
                </option>
              ))}
            </select>

            <select
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by visit date"
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {dates.map((d) => (
                <option key={d} value={d}>
                  {d === 'All' ? 'All Dates' : d}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['All', 'Appointment', 'Walk-in'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTypeFilter(t);
                    setPage(1);
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    typeFilter === t
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* High-Density Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('visitId')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    <span>Visit ID</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('arrivalTime')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    <span>Arrival</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('registrationWaitMin')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer ml-auto"
                  >
                    <span>Reg Wait</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('consultationWaitMin')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer ml-auto"
                  >
                    <span>Consult Wait</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right">Consult Dur</th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('totalTatMin')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer ml-auto"
                  >
                    <span>Total TAT</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('satisfactionScore')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer ml-auto"
                  >
                    <span>Score</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4">Appt Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginatedVisits.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-slate-500">
                    No OPD visits match the current filters.
                  </td>
                </tr>
              ) : (
                paginatedVisits.map((v) => (
                  <tr key={v.visitId} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-4 font-mono font-medium text-slate-900">
                      {v.visitId}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">
                      {v.visitDate}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-800">{v.department}</td>
                    <td className="py-2.5 px-4 text-slate-600">{v.visitType}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">
                      {v.arrivalTime}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {v.registrationWaitMin}m
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                        v.consultationWaitMin >= 45
                          ? 'text-red-700'
                          : v.consultationWaitMin >= 20
                            ? 'text-amber-700'
                            : 'text-slate-900'
                      }`}
                    >
                      {v.consultationWaitMin}m
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                      {v.consultationDurationMin}m
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">
                      {v.totalTatMin}m
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {v.satisfactionScore}/5
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{v.appointmentStatus}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
          <div className="font-mono tabular-nums">
            Showing {filteredVisits.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filteredVisits.length)} of {filteredVisits.length}{' '}
            visits
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 font-medium border border-slate-300 bg-white rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <span className="font-mono tabular-nums">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 font-medium border border-slate-300 bg-white rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
