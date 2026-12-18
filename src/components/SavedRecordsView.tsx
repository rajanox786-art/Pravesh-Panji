import {
  Download,
  Pencil,
  Search,
  Trash2,
  X,
  Camera,
  Check,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { SchoolProfile, StudentRecord } from "../types/register";
import { exportRecordsToCsv } from "../utils/exportCsv";

interface SavedRecordsViewProps {
  records: StudentRecord[];
  sessions: string[];
  classes: string[];
  selectedSession: string;
  selectedClass: string;
  schoolProfile: SchoolProfile;
  onEditRecord: (record: StudentRecord) => void;
  onDeleteRecord: (id: string) => void;
  onGoToScan: () => void;
}

export function SavedRecordsView({
  records,
  sessions,
  classes,
  selectedSession,
  selectedClass,
  schoolProfile,
  onEditRecord,
  onDeleteRecord,
  onGoToScan,
}: SavedRecordsViewProps) {
  const [filterSession, setFilterSession] = useState<string>(selectedSession);
  const [filterClass, setFilterClass] = useState<string>(selectedClass);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setFilterSession(selectedSession);
  }, [selectedSession]);

  useEffect(() => {
    setFilterClass(selectedClass);
  }, [selectedClass]);

  const availableSessions = useMemo(() => {
    const set = new Set<string>([...sessions, ...records.map((r) => r.session.trim())].filter(Boolean));
    return Array.from(set);
  }, [sessions, records]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>([...classes, ...records.map((r) => r.className.trim())].filter(Boolean));
    return Array.from(set);
  }, [classes, records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (filterSession !== "ALL" && rec.session.trim() !== filterSession.trim()) return false;
      if (filterClass !== "ALL" && rec.className.trim() !== filterClass.trim()) return false;
      if (!q) return true;
      return (
        rec.studentName.toLowerCase().includes(q) ||
        rec.fatherName.toLowerCase().includes(q) ||
        rec.admissionNo.toLowerCase().includes(q) ||
        rec.penNo.toLowerCase().includes(q) ||
        rec.mobileNo.toLowerCase().includes(q)
      );
    });
  }, [records, filterSession, filterClass, searchQuery]);

  const genderBreakdown = useMemo(() => {
    let male = 0;
    let female = 0;
    for (const r of filteredRecords) {
      const g = r.gender.toLowerCase();
      if (g === "male" || g === "m" || g === "boy") male++;
      else if (g === "female" || g === "f" || g === "girl") female++;
    }
    return { male, female };
  }, [filteredRecords]);

  const handleExportCsv = () => {
    if (filteredRecords.length === 0) return;
    exportRecordsToCsv(filteredRecords, filterSession, filterClass, schoolProfile);
  };

  const resetFilters = () => {
    setFilterSession("ALL");
    setFilterClass("ALL");
    setSearchQuery("");
  };

  return (
    <div className="space-y-5">
      {/* Filter, Search & Export Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-display font-bold text-slate-900">
              Saved Admission Records · <span lang="hi">दर्ज छात्र पंजी</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5 tabular-nums">
              Showing {filteredRecords.length} of {records.length} saved{" "}
              {records.length === 1 ? "student" : "students"}
              <span className="mx-1.5" aria-hidden="true">·</span>
              Boys: {genderBreakdown.male}
              <span className="mx-1.5" aria-hidden="true">·</span>
              Girls: {genderBreakdown.female}
            </p>
          </div>

          <button
            type="button"
            disabled={filteredRecords.length === 0}
            onClick={handleExportCsv}
            className="min-h-[48px] px-5 py-2.5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Export to Excel (CSV)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
          {/* Session Filter */}
          <div>
            <label htmlFor="filter-session" className="block text-xs font-medium text-slate-600 mb-1">
              Filter Session · <span lang="hi">सत्र</span>
            </label>
            <select
              id="filter-session"
              value={filterSession}
              onChange={(e) => setFilterSession(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 tabular-nums"
            >
              <option value="ALL">All Sessions</option>
              {availableSessions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Class Filter */}
          <div>
            <label htmlFor="filter-class" className="block text-xs font-medium text-slate-600 mb-1">
              Filter Class · <span lang="hi">कक्षा</span>
            </label>
            <select
              id="filter-class"
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            >
              <option value="ALL">All Classes</option>
              {availableClasses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Search Bar */}
          <div className="sm:col-span-2">
            <label htmlFor="records-search" className="block text-xs font-medium text-slate-600 mb-1">
              Search Student, Father, Adm. No., or PEN No. · <span lang="hi">खोजें</span>
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="records-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Type student name, father's name, admission no, or PEN..."
                className="w-full min-h-[44px] pl-9 pr-10 py-2 text-base sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-md"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Empty States */}
      {records.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-8 sm:p-12 text-center">
          <h2 className="text-lg font-display font-semibold text-slate-900">
            No Student Records Saved Yet
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto">
            Scan a page from your Pravesh Panji register or add students manually to store
            them permanently in this app.
          </p>
          <button
            type="button"
            onClick={onGoToScan}
            className="mt-5 min-h-[48px] px-5 py-2.5 inline-flex items-center gap-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-xl transition-colors"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            <span>Scan First Register Page</span>
          </button>
        </section>
      ) : filteredRecords.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <h2 className="text-base font-display font-semibold text-slate-900">
            No Matching Records Found
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Try changing the Session/Class filter or clearing your search query.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 min-h-[44px] px-4 py-2 text-sm font-medium text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors"
          >
            Show All Saved Records
          </button>
        </section>
      ) : (
        <>
          {/* Desktop Ledger Table */}
          <div className="hidden lg:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                    <th className="px-3 py-3 whitespace-nowrap">Adm. No.</th>
                    <th className="px-3 py-3 whitespace-nowrap">PEN No.</th>
                    <th className="px-3 py-3 whitespace-nowrap">Adm. Date</th>
                    <th className="px-3 py-3 whitespace-nowrap">Session · Class</th>
                    <th className="px-3 py-3 whitespace-nowrap">Student Name</th>
                    <th className="px-3 py-3 whitespace-nowrap">Father&apos;s Name</th>
                    <th className="px-3 py-3 whitespace-nowrap">Mother&apos;s Name</th>
                    <th className="px-3 py-3 whitespace-nowrap">DOB</th>
                    <th className="px-3 py-3 whitespace-nowrap">Gender · Cat.</th>
                    <th className="px-3 py-3 whitespace-nowrap">Aadhaar / Mobile</th>
                    <th className="px-3 py-3 whitespace-nowrap">Address</th>
                    <th className="px-3 py-3 whitespace-nowrap">Prev. School</th>
                    <th className="px-3 py-3 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredRecords.map((rec) => {
                    const isConfirming = confirmDeleteId === rec.id;
                    return (
                      <tr
                        key={rec.id}
                        className="hover:bg-slate-50/80 transition-colors even:bg-slate-50/35"
                      >
                        <td className="px-3 py-2.5 font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {rec.admissionNo || "—"}
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                          {rec.penNo || "—"}
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {rec.admissionDate || "—"}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                          {rec.session} · {rec.className}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">
                          {rec.studentName || "—"}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {rec.fatherName || "—"}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {rec.motherName || "—"}
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {rec.dob || "—"}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                          {[rec.gender, rec.category].filter(Boolean).join(" · ") || "—"}
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                          <div>{rec.aadhaarNo || "—"}</div>
                          {rec.mobileNo && (
                            <div className="text-slate-500 mt-0.5">{rec.mobileNo}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700 max-w-[180px] truncate" title={rec.address}>
                          {rec.address || "—"}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 max-w-[160px] truncate" title={rec.previousSchool}>
                          {rec.previousSchool || "—"}
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          {isConfirming ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteRecord(rec.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="min-h-[36px] px-2.5 py-1 inline-flex items-center gap-1 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Confirm</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="min-h-[36px] px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-md"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onEditRecord(rec)}
                                aria-label={`Edit ${rec.studentName || "student"}`}
                                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center text-slate-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg transition-colors"
                              >
                                <Pencil className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(rec.id)}
                                aria-label={`Delete ${rec.studentName || "student"}`}
                                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Student Cards */}
          <div className="lg:hidden space-y-3">
            {filteredRecords.map((rec) => {
              const isConfirming = confirmDeleteId === rec.id;
              return (
                <article
                  key={rec.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-mono tabular-nums text-slate-500">
                        {rec.admissionNo ? `Adm. #${rec.admissionNo}` : "No Adm. No."}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{rec.session}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{rec.className}</span>
                      </div>
                      <h3 className="text-base font-display font-semibold text-slate-900 mt-0.5 truncate">
                        {rec.studentName || "Unnamed Student"}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditRecord(rec)}
                        aria-label={`Edit ${rec.studentName || "student"}`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                      </button>
                      {!isConfirming && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rec.id)}
                          aria-label={`Delete ${rec.studentName || "student"}`}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isConfirming && (
                    <div className="flex items-center justify-between gap-2 p-2.5 bg-red-50 border border-red-200 rounded-lg">
                      <span className="text-xs font-medium text-red-900">
                        Delete this student permanently?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteRecord(rec.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[36px] px-3 text-xs font-semibold text-white bg-red-700 rounded-md"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[36px] px-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs pt-2 border-t border-slate-100">
                    <div>
                      <dt className="text-slate-500">Father&apos;s Name</dt>
                      <dd className="font-medium text-slate-800">{rec.fatherName || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Mother&apos;s Name</dt>
                      <dd className="font-medium text-slate-800">{rec.motherName || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">DOB</dt>
                      <dd className="font-mono tabular-nums text-slate-800">
                        {rec.dob || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Adm. Date</dt>
                      <dd className="font-mono tabular-nums text-slate-800">
                        {rec.admissionDate || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Gender / Category</dt>
                      <dd className="text-slate-800">
                        {[rec.gender, rec.category].filter(Boolean).join(" · ") || "—"}
                      </dd>
                    </div>
                    {rec.penNo && (
                      <div>
                        <dt className="text-slate-500">PEN No. (पी.ई.एन. सं.)</dt>
                        <dd className="font-mono tabular-nums font-medium text-slate-900">
                          {rec.penNo}
                        </dd>
                      </div>
                    )}
                    {rec.aadhaarNo && (
                      <div>
                        <dt className="text-slate-500">Aadhaar No.</dt>
                        <dd className="font-mono tabular-nums text-slate-800">
                          {rec.aadhaarNo}
                        </dd>
                      </div>
                    )}
                    {rec.mobileNo && (
                      <div>
                        <dt className="text-slate-500">Mobile No.</dt>
                        <dd className="font-mono tabular-nums text-slate-800">
                          {rec.mobileNo}
                        </dd>
                      </div>
                    )}
                    {rec.address && (
                      <div className="col-span-2">
                        <dt className="text-slate-500">Address</dt>
                        <dd className="text-slate-800">{rec.address}</dd>
                      </div>
                    )}
                    {rec.previousSchool && (
                      <div className="col-span-2">
                        <dt className="text-slate-500">Previous School</dt>
                        <dd className="text-slate-800">{rec.previousSchool}</dd>
                      </div>
                    )}
                  </dl>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
