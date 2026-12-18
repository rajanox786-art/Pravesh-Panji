import { Settings } from "lucide-react";

export type AppTab = "scan" | "records";

interface HeaderProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  savedCount: number;
  draftCount: number;
  onOpenSettings: () => void;
}

export function Header({
  activeTab,
  onTabChange,
  savedCount,
  draftCount,
  onOpenSettings,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onTabChange("scan")}
          className="text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-700 rounded"
        >
          Pravesh Panji
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium" aria-label="Primary Navigation">
          <button
            type="button"
            onClick={() => onTabChange("scan")}
            className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              activeTab === "scan"
                ? "border-indigo-700 text-indigo-800 font-semibold"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            {draftCount > 0 ? `Scan Register (${draftCount} draft)` : "Scan Register"}
          </button>
          <button
            type="button"
            onClick={() => onTabChange("records")}
            className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              activeTab === "records"
                ? "border-indigo-700 text-indigo-800 font-semibold"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            Saved Records ({savedCount})
          </button>
        </nav>

        {/* Zone 3: Primary utility action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="School Settings and Backup"
            className="min-h-[44px] min-w-[44px] px-3 py-2 inline-flex items-center justify-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-indigo-700"
          >
            <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </div>
    </header>
  );
}
