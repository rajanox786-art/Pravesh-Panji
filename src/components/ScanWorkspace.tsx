import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  RotateCw,
  Save,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  createEmptyDraftRow,
  STUDENT_FIELD_META,
  type DraftStudentRow,
  type StudentFields,
} from "../types/register";
import {
  prepareRegisterImage,
  rotateImageDataUrl,
  type PreparedImage,
} from "../utils/imagePrep";
import { parseRegisterLinesToRows } from "../utils/localOcr";
import { loadDraftRows, saveDraftRows } from "../utils/storage";

interface ScanWorkspaceProps {
  selectedSession: string;
  selectedClass: string;
  existingAdmissionNos: Set<string>;
  onSaveRows: (rows: DraftStudentRow[]) => void;
  onDraftCountChange?: (count: number) => void;
  onGoToSaved: () => void;
}

export function ScanWorkspace({
  selectedSession,
  selectedClass,
  existingAdmissionNos,
  onSaveRows,
  onDraftCountChange,
  onGoToSaved,
}: ScanWorkspaceProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [preparedImage, setPreparedImage] = useState<PreparedImage | null>(null);
  const [showPhotoPanel, setShowPhotoPanel] = useState(true);
  const [photoZoom, setPhotoZoom] = useState<number>(1);
  const [showLineGuide, setShowLineGuide] = useState(false);
  const [lineGuidePct, setLineGuidePct] = useState(32);

  const [rawLinesText, setRawLinesText] = useState("");
  const [showLineEditor, setShowLineEditor] = useState(false);

  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const [scanNotice, setScanNotice] = useState("");
  const [draftRows, setDraftRows] = useState<DraftStudentRow[]>(() => loadDraftRows());
  const [justSavedCount, setJustSavedCount] = useState<number | null>(null);

  useEffect(() => {
    saveDraftRows(draftRows);
    onDraftCountChange?.(draftRows.length);
  }, [draftRows, onDraftCountChange]);

  const runAiOcrScan = async (image: PreparedImage) => {
    setIsScanning(true);
    setScanError("");
    setScanNotice("");
    setJustSavedCount(null);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 45000);

    try {
      const response = await fetch("/api/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: image.base64,
          mimeType: image.mimeType,
          session: selectedSession,
          className: selectedClass,
        }),
      });

      const rawText = await response.text();
      let data: { rows?: Partial<StudentFields>[]; error?: string } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as {
            rows?: Partial<StudentFields>[];
            error?: string;
          };
        } catch {
          const trimmed = rawText.trim().toLowerCase();
          if (response.status === 404 || response.status === 405) {
            throw new Error(
              "AI scan endpoint (/api/ocr) is unavailable on this host. Redeploy with /api/ocr enabled and GEMINI_API_KEY set, or use Paste / Edit Lines.",
            );
          }
          if (
            trimmed.startsWith("<!doctype") ||
            trimmed.startsWith("<html") ||
            trimmed.startsWith("<")
          ) {
            throw new Error(
              "AI scan server timed out or returned a web page instead of OCR data. Please retry or use Paste / Edit Lines.",
            );
          }
          throw new Error(
            `AI scan server returned an unexpected response (HTTP ${response.status}). Check that GEMINI_API_KEY is configured and redeploy.`,
          );
        }
      }

      if (!response.ok) {
        throw new Error(data.error || `Server responded with status ${response.status}`);
      }

      const rawRows = Array.isArray(data.rows) ? data.rows : [];
      if (rawRows.length === 0) {
        setScanNotice(
          "No student rows were detected in this image. Try rotating the photo, scanning a clearer page, or adding rows manually.",
        );
        return;
      }

      const mapped: DraftStudentRow[] = rawRows.map((row) => ({
        ...createEmptyDraftRow(),
        admissionNo: row.admissionNo ?? "",
        penNo: row.penNo ?? "",
        admissionDate: row.admissionDate ?? "",
        studentName: row.studentName ?? "",
        fatherName: row.fatherName ?? "",
        motherName: row.motherName ?? "",
        dob: row.dob ?? "",
        gender: row.gender ?? "",
        category: row.category ?? "",
        aadhaarNo: row.aadhaarNo ?? "",
        mobileNo: row.mobileNo ?? "",
        address: row.address ?? "",
        previousSchool: row.previousSchool ?? "",
      }));

      setDraftRows(mapped);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setScanError(
          "AI scan timed out after 45 seconds. Please retry or add rows manually.",
        );
      } else {
        setScanError(
          err instanceof Error
            ? err.message
            : "Unable to scan register photo with Gemini AI. Please retry or add rows manually.",
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsScanning(false);
    }
  };

  const runSelectedOcr = async (image: PreparedImage) => {
    await runAiOcrScan(image);
  };

  const handleExtractFromRawLines = (appendMode: boolean) => {
    setScanError("");
    setScanNotice("");
    const parsed = parseRegisterLinesToRows(rawLinesText);
    if (parsed.length === 0) {
      setScanNotice(
        "Could not detect student rows from those lines. Put one student per line (separated by | or spaces) or use Key: Value format.",
      );
      return;
    }
    setDraftRows((prev) => (appendMode ? [...prev, ...parsed] : parsed));
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setScanError("");
    setScanNotice("");
    setJustSavedCount(null);

    try {
      const prepped = await prepareRegisterImage(file);
      setPreparedImage(prepped);
      setShowPhotoPanel(true);
      setPhotoZoom(1);
      await runSelectedOcr(prepped);
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : "Could not process selected image.",
      );
    }
  };

  const handleRotatePhoto = async () => {
    if (!preparedImage || isScanning) return;
    try {
      const rotated = await rotateImageDataUrl(preparedImage.dataUrl, 90);
      setPreparedImage(rotated);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Could not rotate image.");
    }
  };

  const handleClearPhoto = () => {
    setPreparedImage(null);
    setScanError("");
    setScanNotice("");
    setPhotoZoom(1);
    if (cameraInputRef.current) cameraInputRef.current.value = "";
    if (galleryInputRef.current) galleryInputRef.current.value = "";
  };

  const handleAddEmptyRow = () => {
    setJustSavedCount(null);
    setDraftRows((prev) => [...prev, createEmptyDraftRow()]);
  };

  const handleDeleteRow = (tempId: string) => {
    setDraftRows((prev) => prev.filter((r) => r.tempId !== tempId));
  };

  const handleCellChange = (
    tempId: string,
    key: keyof StudentFields,
    value: string,
  ) => {
    setDraftRows((prev) =>
      prev.map((row) => (row.tempId === tempId ? { ...row, [key]: value } : row)),
    );
  };

  const handleClearAllDrafts = () => {
    setDraftRows([]);
    setScanNotice("");
    setScanError("");
  };

  const handleSaveAll = () => {
    const nonEmptyRows = draftRows.filter((row) =>
      Boolean(
        row.studentName.trim() ||
          row.admissionNo.trim() ||
          row.penNo.trim() ||
          row.fatherName.trim() ||
          row.aadhaarNo.trim() ||
          row.mobileNo.trim(),
      ),
    );
    if (nonEmptyRows.length === 0) {
      setScanError("Please fill in at least one student row before saving.");
      return;
    }

    onSaveRows(nonEmptyRows);
    setJustSavedCount(nonEmptyRows.length);
    setDraftRows([]);
    setPreparedImage(null);
    setScanError("");
    setScanNotice("");
    if (cameraInputRef.current) cameraInputRef.current.value = "";
    if (galleryInputRef.current) galleryInputRef.current.value = "";
  };

  const handleDrop = async (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      await handleFileSelected(file);
    } else if (file) {
      setScanError("Please drop an image file (JPEG, PNG, or WebP).");
    }
  };

  return (
    <div className="space-y-6">
      {/* Hidden File Inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => void handleFileSelected(e.target.files?.[0])}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleFileSelected(e.target.files?.[0])}
        className="hidden"
      />

      {/* Saved Confirmation Banner */}
      {justSavedCount !== null && (
        <div
          role="status"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-950"
        >
          <div className="flex items-start sm:items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold tabular-nums">
                Saved {justSavedCount} {justSavedCount === 1 ? "student" : "students"} to{" "}
                {selectedSession} · {selectedClass}
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                Records are safely stored in your browser and ready for Excel CSV export.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToSaved}
            className="min-h-[44px] px-4 py-2 text-sm font-semibold text-emerald-900 bg-white hover:bg-emerald-100 border border-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            View Saved Records
          </button>
        </div>
      )}

      {/* Primary Capture & Upload Card */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => void handleDrop(e)}
        className={`bg-white border rounded-xl p-5 sm:p-6 transition-colors ${
          isDragging
            ? "border-indigo-600 bg-indigo-50/40"
            : "border-slate-200"
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-2xl">
            <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-slate-900">
              Scan Pravesh Panji Page · <span lang="hi">प्रवेश पंजी स्कैन करें</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
              Take a photo or upload a register page to extract student records with Gemini AI for{" "}
              <span className="font-semibold text-slate-800">
                {selectedSession} · {selectedClass}
              </span>
              .
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={isScanning}
              onClick={() => cameraInputRef.current?.click()}
              className="min-h-[52px] px-5 py-3 inline-flex items-center justify-center gap-2.5 text-sm sm:text-base font-semibold text-white bg-indigo-700 hover:bg-indigo-800 active:scale-[0.99] disabled:opacity-60 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Camera className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Take Photo (Camera)</span>
            </button>

            <button
              type="button"
              disabled={isScanning}
              onClick={() => galleryInputRef.current?.click()}
              className="min-h-[52px] px-5 py-3 inline-flex items-center justify-center gap-2.5 text-sm sm:text-base font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 active:scale-[0.99] disabled:opacity-60 border border-slate-300 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ImageIcon className="w-5 h-5 shrink-0 text-slate-700" aria-hidden="true" />
              <span>Upload from Gallery</span>
            </button>
          </div>
        </div>

        {/* OCR Engine & Manual Line Tools */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-600 mr-1">OCR Engine:</span>
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <div className="min-h-[38px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-semibold bg-white text-indigo-800 rounded-md shadow-xs whitespace-nowrap">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Gemini AI Scan</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLineEditor((v) => !v)}
              className="min-h-[40px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors whitespace-nowrap"
            >
              <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{showLineEditor ? "Hide Line Extractor" : "Paste / Edit Lines"}</span>
            </button>

            <button
              type="button"
              onClick={handleAddEmptyRow}
              className="min-h-[40px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>+ Add Row Manually</span>
            </button>
          </div>
        </div>
      </section>

      {/* Scanning Progress Banner & Skeleton */}
      {isScanning && (
        <section
          aria-live="polite"
          className="bg-white border border-indigo-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-indigo-700 animate-spin shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Scanning Register with AI... · रजिस्टर स्कैन हो रहा है...
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Extracting student rows, PEN, dates, Aadhaar, and Hindi/English names.
              </p>
            </div>
          </div>
          <div className="space-y-2.5" aria-hidden="true">
            <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
          </div>
        </section>
      )}

      {/* Error / Notice Alerts */}
      {scanError && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-950"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">OCR Scan Issue</p>
              <p className="text-xs sm:text-sm text-red-800 mt-0.5">{scanError}</p>
            </div>
          </div>
          {preparedImage && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void runSelectedOcr(preparedImage)}
                className="min-h-[44px] px-3.5 py-2 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-red-900 bg-white hover:bg-red-100 border border-red-300 rounded-lg whitespace-nowrap"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          )}
        </div>
      )}

      {scanNotice && !scanError && (
        <div
          role="status"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-950"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm text-amber-900">{scanNotice}</p>
          </div>
          <button
            type="button"
            onClick={handleAddEmptyRow}
            className="min-h-[44px] px-4 py-2 inline-flex items-center gap-1.5 text-sm font-medium text-amber-950 bg-white hover:bg-amber-100 border border-amber-300 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Row Manually</span>
          </button>
        </div>
      )}

      {/* Raw Lines / Manual Line Extractor */}
      {showLineEditor && (
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-display font-semibold text-slate-900">
                Line-by-Line Text Extractor · <span lang="hi">टेक्स्ट लाइन से डेटा निकालें</span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Edit OCR lines or paste lines manually (e.g.{" "}
                <span className="font-mono text-slate-800">
                  1042 | 21045678901 | 17.04.2025 | Rahul Kumar | Ramesh Kumar | 15.05.2010 | Male | OBC | 6207133822
                </span>
                ).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowLineEditor(false)}
              aria-label="Close line extractor"
              className="min-h-[38px] min-w-[38px] self-end sm:self-auto inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 rounded-lg"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <textarea
            value={rawLinesText}
            onChange={(e) => setRawLinesText(e.target.value)}
            rows={5}
            placeholder={"Paste or type register lines here (one student per line)...\n101 | 21098765432 | 17.04.2025 | Ankit Kumar | Suresh Prasad | 12.03.2010 | Male | OBC | 6207133822 | Rampur"}
            className="w-full p-3 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              Automatically detects Admission No., 11-digit PEN, 12-digit Aadhaar, 10-digit Mobile, Dates, Gender &amp; Category.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {draftRows.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleExtractFromRawLines(true)}
                  className="min-h-[42px] px-3.5 py-2 text-xs sm:text-sm font-medium text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  Append Rows
                </button>
              )}
              <button
                type="button"
                disabled={!rawLinesText.trim()}
                onClick={() => handleExtractFromRawLines(false)}
                className="min-h-[42px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              >
                Extract Rows from Lines
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Uploaded Register Photo Reference Strip */}
      {preparedImage && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
              <span>Register Photo Reference</span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {preparedImage.width} × {preparedImage.height}px
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isScanning}
                onClick={() => void handleRotatePhoto()}
                className="min-h-[40px] px-2.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Rotate 90°</span>
              </button>
              <button
                type="button"
                onClick={() => setPhotoZoom((z) => (z >= 2 ? 1 : Number((z + 0.5).toFixed(1))))}
                className="min-h-[40px] px-2.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap tabular-nums"
              >
                {photoZoom >= 2 ? (
                  <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Zoom {Math.round(photoZoom * 100)}%</span>
              </button>
              <button
                type="button"
                onClick={() => setShowLineGuide((v) => !v)}
                className={`min-h-[40px] px-2.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap ${
                  showLineGuide
                    ? "bg-amber-50 text-amber-900 border-amber-300"
                    : "text-slate-700 hover:bg-slate-100 border-slate-200"
                }`}
              >
                <span>{showLineGuide ? "Hide Line Ruler" : "Line Ruler"}</span>
              </button>
              <button
                type="button"
                disabled={isScanning}
                onClick={() => void runSelectedOcr(preparedImage)}
                className="min-h-[40px] px-2.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>AI Scan</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPhotoPanel((v) => !v)}
                className="min-h-[40px] px-2.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                {showPhotoPanel ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hide Photo</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Show Photo</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleClearPhoto}
                aria-label="Remove uploaded photo"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {showPhotoPanel && (
            <div className="bg-slate-100">
              {showLineGuide && (
                <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 flex items-center gap-3">
                  <label htmlFor="line-guide-slider" className="text-xs font-medium text-amber-950 whitespace-nowrap">
                    Move Line Guide:
                  </label>
                  <input
                    id="line-guide-slider"
                    type="range"
                    min={5}
                    max={92}
                    value={lineGuidePct}
                    onChange={(e) => setLineGuidePct(Number(e.target.value))}
                    className="flex-1 accent-amber-600"
                  />
                  <span className="text-xs font-mono tabular-nums text-amber-900">
                    {lineGuidePct}%
                  </span>
                </div>
              )}
              <div className="p-3 flex justify-center max-h-[420px] overflow-auto">
                <div
                  className="relative inline-block origin-top"
                  style={{ width: `${Math.round(photoZoom * 100)}%`, maxWidth: photoZoom === 1 ? "100%" : "none" }}
                >
                  <img
                    src={preparedImage.dataUrl}
                    alt="Uploaded school admission register page"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto object-contain rounded-lg border border-slate-200 block"
                  />
                  {showLineGuide && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 right-0 h-8 -translate-y-1/2 border-y-2 border-amber-500 bg-amber-300/20"
                      style={{ top: `${lineGuidePct}%` }}
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Editable Preview & Verification Section */}
      {draftRows.length > 0 && (
        <section className="space-y-4">
          {/* Verification Toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-display font-semibold text-slate-900">
                Verify &amp; Edit Extracted Data · <span lang="hi">सत्यापन तालिका</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 tabular-nums mt-0.5">
                {draftRows.length} {draftRows.length === 1 ? "row" : "rows"} ready for{" "}
                <span className="font-medium text-slate-900">
                  {selectedSession} · {selectedClass}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleAddEmptyRow}
                className="min-h-[44px] px-4 py-2 inline-flex items-center gap-1.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>+ Add Row</span>
              </button>

              <button
                type="button"
                onClick={handleClearAllDrafts}
                className="min-h-[44px] px-3.5 py-2 text-sm font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
              >
                Discard
              </button>

              <button
                type="button"
                onClick={handleSaveAll}
                className="min-h-[48px] px-5 py-2.5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap shadow-xs cursor-pointer"
              >
                <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Save All to App Database</span>
              </button>
            </div>
          </div>

          {/* Desktop Editable Ledger Table */}
          <div className="hidden lg:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                    <th className="px-3 py-3 w-12 text-center sticky left-0 bg-slate-50 border-r border-slate-200">
                      #
                    </th>
                    {STUDENT_FIELD_META.map((col) => (
                      <th key={col.key} className={`px-2.5 py-2.5 ${col.widthClass ?? ""}`}>
                        <div>{col.labelEn}</div>
                        <div lang="hi" className="text-[11px] font-normal text-slate-500">
                          {col.labelHi}
                        </div>
                      </th>
                    ))}
                    <th className="px-3 py-3 w-14 text-center">Del</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {draftRows.map((row, idx) => {
                    const normalizedAdm = row.admissionNo.trim().toLowerCase();
                    const isDuplicate =
                      normalizedAdm.length > 0 &&
                      existingAdmissionNos.has(normalizedAdm);

                    return (
                      <tr
                        key={row.tempId}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="px-2 py-2 text-center text-xs font-mono tabular-nums text-slate-500 sticky left-0 bg-white border-r border-slate-200">
                          {String(idx + 1).padStart(2, "0")}
                        </td>
                        {STUDENT_FIELD_META.map((col) => {
                          const val = row[col.key];
                          const showDupWarn = col.key === "admissionNo" && isDuplicate;
                          return (
                            <td key={col.key} className="px-1.5 py-1.5 align-top">
                              {col.type === "select" && col.options ? (
                                <select
                                  aria-label={`Row ${idx + 1} ${col.labelEn}`}
                                  value={val}
                                  onChange={(e) =>
                                    handleCellChange(row.tempId, col.key, e.target.value)
                                  }
                                  className="w-full min-h-[38px] px-2 py-1 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
                                >
                                  <option value="">--</option>
                                  {col.options.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                  {val && !col.options.includes(val) && (
                                    <option value={val}>{val}</option>
                                  )}
                                </select>
                              ) : (
                                <div>
                                  <input
                                    type="text"
                                    aria-label={`Row ${idx + 1} ${col.labelEn}`}
                                    value={val}
                                    onChange={(e) =>
                                      handleCellChange(row.tempId, col.key, e.target.value)
                                    }
                                    placeholder={col.placeholder}
                                    className={`w-full min-h-[38px] px-2 py-1 text-sm bg-white border rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 ${
                                      col.mono ? "font-mono tabular-nums" : ""
                                    } ${
                                      showDupWarn
                                        ? "border-amber-500 bg-amber-50/50"
                                        : "border-slate-200"
                                    }`}
                                  />
                                  {showDupWarn && (
                                    <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-amber-800">
                                      <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                                      <span>Already saved</span>
                                    </p>
                                  )}
                                </div>
                              )}
                            </td>
                          );
                        })}
                        <td className="px-2 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(row.tempId)}
                            aria-label={`Delete row ${idx + 1}`}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Touch-Friendly Editable Cards */}
          <div className="lg:hidden space-y-4">
            {draftRows.map((row, idx) => {
              const normalizedAdm = row.admissionNo.trim().toLowerCase();
              const isDuplicate =
                normalizedAdm.length > 0 &&
                existingAdmissionNos.has(normalizedAdm);

              return (
                <article
                  key={row.tempId}
                  className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-mono font-semibold text-slate-800 tabular-nums">
                        Row {String(idx + 1).padStart(2, "0")}
                      </span>
                      {row.studentName && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-sm font-medium text-slate-700 truncate max-w-[180px]">
                            {row.studentName}
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(row.tempId)}
                      aria-label={`Delete row ${idx + 1}`}
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  {isDuplicate && (
                    <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs font-medium text-amber-900">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                      <span>
                        Admission No. {row.admissionNo} already exists in {selectedSession} · {selectedClass}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    {STUDENT_FIELD_META.map((col) => {
                      const isFullWidth =
                        col.key === "studentName" ||
                        col.key === "fatherName" ||
                        col.key === "motherName" ||
                        col.key === "address" ||
                        col.key === "previousSchool";

                      return (
                        <div key={col.key} className={isFullWidth ? "col-span-2" : ""}>
                          <label
                            htmlFor={`mob-${row.tempId}-${col.key}`}
                            className="block text-xs font-medium text-slate-600 mb-1"
                          >
                            {col.labelEn} · <span lang="hi">{col.labelHi}</span>
                          </label>
                          {col.type === "select" && col.options ? (
                            <select
                              id={`mob-${row.tempId}-${col.key}`}
                              value={row[col.key]}
                              onChange={(e) =>
                                handleCellChange(row.tempId, col.key, e.target.value)
                              }
                              className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                            >
                              <option value="">-- Select --</option>
                              {col.options.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                              {row[col.key] && !col.options.includes(row[col.key]) && (
                                <option value={row[col.key]}>{row[col.key]}</option>
                              )}
                            </select>
                          ) : (
                            <input
                              id={`mob-${row.tempId}-${col.key}`}
                              type="text"
                              value={row[col.key]}
                              onChange={(e) =>
                                handleCellChange(row.tempId, col.key, e.target.value)
                              }
                              placeholder={col.placeholder}
                              className={`w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 ${
                                col.mono ? "font-mono tabular-nums" : ""
                              }`}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}

            {/* Bottom Save Action for Mobile */}
            <div className="pt-2 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleAddEmptyRow}
                className="w-full min-h-[48px] px-4 py-3 inline-flex items-center justify-center gap-2 text-sm font-medium text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>+ Add Another Student Row</span>
              </button>
              <button
                type="button"
                onClick={handleSaveAll}
                className="w-full min-h-[52px] px-5 py-3 inline-flex items-center justify-center gap-2 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl shadow-sm"
              >
                <Save className="w-5 h-5" aria-hidden="true" />
                <span>
                  Save All ({draftRows.length}) to {selectedSession} · {selectedClass}
                </span>
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
