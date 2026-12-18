import { Plus, X, Check } from "lucide-react";
import { useState } from "react";

interface ContextBarProps {
  sessions: string[];
  classes: string[];
  selectedSession: string;
  selectedClass: string;
  onSessionChange: (session: string) => void;
  onClassChange: (className: string) => void;
  onAddSession: (newSession: string) => boolean;
  contextSavedCount: number;
  totalSavedCount: number;
}

export function ContextBar({
  sessions,
  classes,
  selectedSession,
  selectedClass,
  onSessionChange,
  onClassChange,
  onAddSession,
  contextSavedCount,
  totalSavedCount,
}: ContextBarProps) {
  const [addingSession, setAddingSession] = useState(false);
  const [sessionInput, setSessionInput] = useState("");
  const [sessionError, setSessionError] = useState("");

  const handleSaveSession = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = sessionInput.trim();
    if (!trimmed) {
      setSessionError("Enter a session (e.g. 2027-28)");
      return;
    }
    const ok = onAddSession(trimmed);
    if (!ok) {
      setSessionError("Session already exists");
      return;
    }
    setSessionInput("");
    setSessionError("");
    setAddingSession(false);
  };

  return (
    <section
      aria-label="Session and Class Selection"
      className="bg-white border-b border-slate-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 flex-1 max-w-2xl">
            {/* Academic Session Selector */}
            <div>
              <label
                htmlFor="session-select"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                Academic Session · <span lang="hi">शैक्षणिक सत्र</span>
              </label>
              <div className="flex items-center gap-2">
                <select
                  id="session-select"
                  value={selectedSession}
                  onChange={(e) => onSessionChange(e.target.value)}
                  className="flex-1 min-h-[44px] px-3 py-2 text-sm font-medium text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 tabular-nums"
                >
                  {sessions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setAddingSession((prev) => !prev);
                    setSessionError("");
                  }}
                  className="min-h-[44px] px-3 py-2 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>New Session</span>
                </button>
              </div>
            </div>

            {/* Class Selector (Class 9 & Class 11 only) */}
            <div>
              <label
                htmlFor="class-select"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                Class · <span lang="hi">कक्षा</span>
              </label>
              <select
                id="class-select"
                value={selectedClass}
                onChange={(e) => onClassChange(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-medium text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
              >
                {classes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Unboxed Metadata Summary */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-600 tabular-nums lg:pb-2.5">
            <span className="font-medium text-slate-900">{selectedSession}</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-900">{selectedClass}</span>
            <span aria-hidden="true">·</span>
            <span>{contextSavedCount} saved here</span>
            <span aria-hidden="true">·</span>
            <span>{totalSavedCount} total in register</span>
          </div>
        </div>

        {/* Inline Add New Session Form */}
        {addingSession && (
          <form
            onSubmit={handleSaveSession}
            className="mt-3 pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center gap-2.5"
          >
            <label htmlFor="new-session-input" className="text-xs font-medium text-slate-700 shrink-0">
              Add Academic Session:
            </label>
            <input
              id="new-session-input"
              type="text"
              value={sessionInput}
              onChange={(e) => {
                setSessionInput(e.target.value);
                setSessionError("");
              }}
              placeholder="e.g. 2027-28"
              autoFocus
              className="min-h-[44px] px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 w-full sm:w-48"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 inline-flex items-center gap-1.5 text-sm font-medium text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Add Session</span>
              </button>
              <button
                type="button"
                onClick={() => setAddingSession(false)}
                aria-label="Cancel adding session"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {sessionError && (
              <span className="text-xs font-medium text-red-700">{sessionError}</span>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
