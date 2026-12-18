import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { BackupPayload, SchoolProfile, StudentRecord } from "../types/register";
import { exportBackupJson } from "../utils/exportCsv";
import { parseBackupFile } from "../utils/storage";

interface SettingsBackupModalProps {
  schoolProfile: SchoolProfile;
  sessions: string[];
  classes: string[];
  records: StudentRecord[];
  onSaveProfile: (profile: SchoolProfile) => void;
  onRestoreBackup: (payload: BackupPayload, mode: "merge" | "replace") => void;
  onClearAllRecords: () => void;
  onClose: () => void;
}

export function SettingsBackupModal({
  schoolProfile,
  sessions,
  classes,
  records,
  onSaveProfile,
  onRestoreBackup,
  onClearAllRecords,
  onClose,
}: SettingsBackupModalProps) {
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const savedTimerRef = useRef<number | null>(null);

  const [schoolName, setSchoolName] = useState(schoolProfile.schoolName);
  const [udiseCode, setUdiseCode] = useState(schoolProfile.udiseCode);
  const [profileSaved, setProfileSaved] = useState(false);

  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [restoreError, setRestoreError] = useState("");
  const [restoreSuccess, setRestoreSuccess] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setSchoolName(schoolProfile.schoolName);
    setUdiseCode(schoolProfile.udiseCode);
  }, [schoolProfile]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  const handleSaveSchool = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({
      schoolName: schoolName.trim(),
      udiseCode: udiseCode.trim(),
    });
    setProfileSaved(true);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => setProfileSaved(false), 2500);
  };

  const handleBackupDownload = () => {
    setRestoreError("");
    exportBackupJson({
      version: 1,
      exportedAt: new Date().toISOString(),
      schoolProfile: { schoolName: schoolName.trim(), udiseCode: udiseCode.trim() },
      sessions,
      classes,
      records,
    });
    setRestoreSuccess(`Backup JSON downloaded (${records.length} student records).`);
  };

  const handleRestoreFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setRestoreError("");
    setRestoreSuccess("");
    try {
      const text = await file.text();
      const parsed = parseBackupFile(text);
      setPendingRestore(parsed);
    } catch (err) {
      setRestoreError(
        err instanceof Error ? err.message : "Could not read backup JSON file.",
      );
      setPendingRestore(null);
    } finally {
      if (restoreInputRef.current) restoreInputRef.current.value = "";
    }
  };

  const applyRestore = (mode: "merge" | "replace") => {
    if (!pendingRestore) return;
    onRestoreBackup(pendingRestore, mode);
    setRestoreSuccess(
      mode === "replace"
        ? `Restored ${pendingRestore.records.length} student records from backup.`
        : `Merged ${pendingRestore.records.length} backup records into your register.`,
    );
    setPendingRestore(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full sm:max-w-xl max-h-[92dvh] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2 id="settings-modal-title" className="text-base sm:text-lg font-display font-semibold text-slate-900">
              Settings &amp; Backup · <span lang="hi">सेटिंग्स और बैकअप</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              School header details, JSON backup, and local register management
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* School Profile */}
          <form onSubmit={handleSaveSchool} className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              School Details (Optional · Shown in CSV Export)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="school-name" className="block text-xs font-medium text-slate-600 mb-1">
                  School Name · <span lang="hi">विद्यालय का नाम</span>
                </label>
                <input
                  id="school-name"
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="e.g. Govt. High School, Rampur"
                  className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
              <div>
                <label htmlFor="udise-code" className="block text-xs font-medium text-slate-600 mb-1">
                  UDISE Code
                </label>
                <input
                  id="udise-code"
                  type="text"
                  value={udiseCode}
                  onChange={(e) => setUdiseCode(e.target.value)}
                  placeholder="11 digits"
                  className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono tabular-nums bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors"
              >
                Save School Details
              </button>
              {profileSaved && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Saved</span>
                </span>
              )}
            </div>
          </form>

          {/* Backup & Restore */}
          <div className="pt-5 border-t border-slate-200 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Backup &amp; Restore Data · <span lang="hi">डेटा बैकअप और रीस्टोर</span>
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Download a JSON backup before switching phones or clearing browser storage. Currently storing{" "}
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {records.length}
                </span>{" "}
                student records locally.
              </p>
            </div>

            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleRestoreFileSelected(e.target.files?.[0])}
              className="hidden"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleBackupDownload}
                className="min-h-[48px] px-4 py-2.5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-xl transition-colors"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Backup Data (JSON)</span>
              </button>

              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="min-h-[48px] px-4 py-2.5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition-colors"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Restore Backup</span>
              </button>
            </div>

            {restoreError && (
              <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-900">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
                <span>{restoreError}</span>
              </div>
            )}

            {restoreSuccess && (
              <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>{restoreSuccess}</span>
              </div>
            )}

            {pendingRestore && (
              <div className="p-4 bg-slate-50 border border-slate-300 rounded-xl space-y-3">
                <p className="text-sm font-semibold text-slate-900 tabular-nums">
                  Backup File Ready: {pendingRestore.records.length} student records across{" "}
                  {pendingRestore.sessions.length} sessions
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => applyRestore("merge")}
                    className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg"
                  >
                    Merge with Existing
                  </button>
                  <button
                    type="button"
                    onClick={() => applyRestore("replace")}
                    className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg"
                  >
                    Replace All Current Data
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingRestore(null)}
                    className="min-h-[44px] px-3 py-2 text-xs sm:text-sm font-medium text-slate-600 hover:bg-slate-200 rounded-lg"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Danger Zone: Clear Local Records */}
          {records.length > 0 && (
            <div className="pt-5 border-t border-slate-200">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="min-h-[44px] px-3 py-2 inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Clear All Saved Student Records</span>
                </button>
              ) : (
                <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs font-medium text-red-900">
                    Delete all {records.length} student records from this device? Take a JSON backup first.
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onClearAllRecords();
                        setConfirmReset(false);
                      }}
                      className="min-h-[40px] px-3.5 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg"
                    >
                      Yes, Clear All
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
