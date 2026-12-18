/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BookOpenCheck, Camera, FolderArchive } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ContextBar } from "./components/ContextBar";
import { EditStudentModal } from "./components/EditStudentModal";
import { Header, type AppTab } from "./components/Header";
import { SavedRecordsView } from "./components/SavedRecordsView";
import { ScanWorkspace } from "./components/ScanWorkspace";
import { SettingsBackupModal } from "./components/SettingsBackupModal";
import type {
  BackupPayload,
  DraftStudentRow,
  SchoolProfile,
  StudentRecord,
} from "./types/register";
import {
  loadActiveSelection,
  loadClasses,
  loadRecords,
  loadSchoolProfile,
  loadSessions,
  saveActiveSelection,
  saveClasses,
  saveRecords,
  saveSchoolProfile,
  saveSessions,
  toStudentRecord,
} from "./utils/storage";

export default function App() {
  const [sessions, setSessions] = useState<string[]>(() => loadSessions());
  const [classes, setClasses] = useState<string[]>(() => loadClasses());
  const [schoolProfile, setSchoolProfile] = useState<SchoolProfile>(() =>
    loadSchoolProfile(),
  );
  const [records, setRecords] = useState<StudentRecord[]>(() => loadRecords());

  const [initialSelection] = useState(() => loadActiveSelection(sessions, classes));

  const [selectedSession, setSelectedSession] = useState<string>(
    initialSelection.session,
  );
  const [selectedClass, setSelectedClass] = useState<string>(
    initialSelection.className,
  );
  const [activeTab, setActiveTab] = useState<AppTab>("scan");
  const [draftCount, setDraftCount] = useState<number>(0);
  const [showSettings, setShowSettings] = useState(false);
  const [editingRecord, setEditingRecord] = useState<StudentRecord | null>(null);

  useEffect(() => {
    saveActiveSelection(selectedSession, selectedClass);
  }, [selectedSession, selectedClass]);

  const contextSavedRecords = useMemo(
    () =>
      records.filter(
        (r) => r.session === selectedSession && r.className === selectedClass,
      ),
    [records, selectedSession, selectedClass],
  );

  const existingAdmissionNos = useMemo(() => {
    const set = new Set<string>();
    for (const r of contextSavedRecords) {
      const adm = r.admissionNo.trim().toLowerCase();
      if (adm) set.add(adm);
    }
    return set;
  }, [contextSavedRecords]);

  const handleAddSession = (newSession: string): boolean => {
    const exists = sessions.some(
      (s) => s.toLowerCase() === newSession.toLowerCase(),
    );
    if (exists) return false;
    const updated = [...sessions, newSession];
    setSessions(updated);
    saveSessions(updated);
    setSelectedSession(newSession);
    return true;
  };

  const handleSaveDraftRows = (rows: DraftStudentRow[]) => {
    const newRecords = rows.map((row) =>
      toStudentRecord(row, selectedSession, selectedClass),
    );
    const updated = [...records, ...newRecords];
    setRecords(updated);
    saveRecords(updated);
  };

  const handleUpdateRecord = (updatedRec: StudentRecord) => {
    const updated = records.map((r) =>
      r.id === updatedRec.id ? updatedRec : r,
    );
    setRecords(updated);
    saveRecords(updated);
    setEditingRecord(null);
  };

  const handleDeleteRecord = (id: string) => {
    const updated = records.filter((r) => r.id !== id);
    setRecords(updated);
    saveRecords(updated);
  };

  const handleSaveSchoolProfile = (profile: SchoolProfile) => {
    setSchoolProfile(profile);
    saveSchoolProfile(profile);
  };

  const handleRestoreBackup = (
    payload: BackupPayload,
    mode: "merge" | "replace",
  ) => {
    if (mode === "replace") {
      setRecords(payload.records);
      saveRecords(payload.records);

      setSessions(payload.sessions);
      saveSessions(payload.sessions);

      setClasses(payload.classes);
      saveClasses(payload.classes);

      setSchoolProfile(payload.schoolProfile);
      saveSchoolProfile(payload.schoolProfile);

      const targetSession = payload.records[0]?.session || payload.sessions[0];
      const targetClass = payload.records[0]?.className || payload.classes[0];
      if (targetSession) setSelectedSession(targetSession);
      if (targetClass) setSelectedClass(targetClass);
    } else {
      const existingIds = new Set(records.map((r) => r.id));
      const newRecs = payload.records.filter((r) => !existingIds.has(r.id));
      const mergedRecords = [...records, ...newRecs];
      setRecords(mergedRecords);
      saveRecords(mergedRecords);

      const mergedSessions = Array.from(
        new Set([...sessions, ...payload.sessions]),
      );
      setSessions(mergedSessions);
      saveSessions(mergedSessions);

      const mergedClasses = Array.from(
        new Set([...classes, ...payload.classes]),
      );
      setClasses(mergedClasses);
      saveClasses(mergedClasses);

      if (!schoolProfile.schoolName && payload.schoolProfile.schoolName) {
        setSchoolProfile(payload.schoolProfile);
        saveSchoolProfile(payload.schoolProfile);
      }

      if (records.length === 0 && newRecs.length > 0) {
        setSelectedSession(newRecs[0].session);
        setSelectedClass(newRecs[0].className);
      }
    }
  };

  const handleClearAllRecords = () => {
    setRecords([]);
    saveRecords([]);
  };

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 text-slate-900 pb-16 md:pb-0">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        savedCount={records.length}
        draftCount={draftCount}
        onOpenSettings={() => setShowSettings(true)}
      />

      <ContextBar
        sessions={sessions}
        classes={classes}
        selectedSession={selectedSession}
        selectedClass={selectedClass}
        onSessionChange={setSelectedSession}
        onClassChange={setSelectedClass}
        onAddSession={handleAddSession}
        contextSavedCount={contextSavedRecords.length}
        totalSavedCount={records.length}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6">
        <div className={activeTab === "scan" ? "block" : "hidden"}>
          <ScanWorkspace
            selectedSession={selectedSession}
            selectedClass={selectedClass}
            existingAdmissionNos={existingAdmissionNos}
            onSaveRows={handleSaveDraftRows}
            onDraftCountChange={setDraftCount}
            onGoToSaved={() => setActiveTab("records")}
          />
        </div>
        {activeTab === "records" && (
          <SavedRecordsView
            records={records}
            sessions={sessions}
            classes={classes}
            selectedSession={selectedSession}
            selectedClass={selectedClass}
            schoolProfile={schoolProfile}
            onEditRecord={setEditingRecord}
            onDeleteRecord={handleDeleteRecord}
            onGoToScan={() => setActiveTab("scan")}
          />
        )}
      </main>

      <footer className="hidden md:block border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between text-xs text-slate-500">
          <span>
            {schoolProfile.schoolName
              ? `${schoolProfile.schoolName}${schoolProfile.udiseCode ? ` · UDISE ${schoolProfile.udiseCode}` : ""}`
              : "Pravesh Panji · School Admission Register Digitizer"}
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="hover:text-slate-900 underline-offset-4 hover:underline"
            >
              Backup &amp; Restore JSON
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (compact 52px for thumb-zone ergonomics) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[52px] bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-3 items-center"
      >
        <button
          type="button"
          onClick={() => setActiveTab("scan")}
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            activeTab === "scan"
              ? "text-indigo-800 font-semibold"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <Camera className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] leading-none whitespace-nowrap tabular-nums">
            {draftCount > 0 ? `Scan (${draftCount})` : "Scan Page"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("records")}
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            activeTab === "records"
              ? "text-indigo-800 font-semibold"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <BookOpenCheck className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] leading-none whitespace-nowrap tabular-nums">
            Records ({records.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setShowSettings(true)}
          className="h-full flex flex-col items-center justify-center gap-0.5 text-slate-500 hover:text-slate-800 transition-colors"
        >
          <FolderArchive className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] leading-none whitespace-nowrap">
            Backup
          </span>
        </button>
      </nav>

      {editingRecord && (
        <EditStudentModal
          record={editingRecord}
          sessions={sessions}
          classes={classes}
          onSave={handleUpdateRecord}
          onClose={() => setEditingRecord(null)}
        />
      )}

      {showSettings && (
        <SettingsBackupModal
          schoolProfile={schoolProfile}
          sessions={sessions}
          classes={classes}
          records={records}
          onSaveProfile={handleSaveSchoolProfile}
          onRestoreBackup={handleRestoreBackup}
          onClearAllRecords={handleClearAllRecords}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
