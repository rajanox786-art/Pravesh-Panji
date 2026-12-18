import { createEmptyDraftRow, type DraftStudentRow } from "../types/register";

export type LocalOcrLanguage = "eng+hin" | "eng" | "hin";

export interface LocalOcrProgress {
  status: string;
  progress: number;
}

export interface LocalOcrResult {
  rawText: string;
  rows: DraftStudentRow[];
  usedLang: string;
  fallbackNotice?: string;
}

/**
 * Enhances a register photo for OCR: upscales small images, converts to grayscale,
 * and stretches contrast so handwritten/printed ink stands out from paper lines.
 */
export function preprocessImageForOcr(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;

      const maxDim = Math.max(srcW, srcH);
      let scale = 1;
      if (maxDim < 1400) {
        scale = Math.min(2, 1600 / maxDim);
      } else if (maxDim > 2400) {
        scale = 2400 / maxDim;
      }

      const w = Math.round(srcW * scale);
      const h = Math.round(srcH * scale);

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;

      // Build luminance histogram for 5th-95th percentile contrast stretch
      const hist = new Uint32Array(256);
      const totalPixels = w * h;
      for (let i = 0; i < data.length; i += 4) {
        const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        hist[lum]++;
      }

      let low = 0;
      let acc = 0;
      const lowTarget = totalPixels * 0.04;
      for (let v = 0; v < 256; v++) {
        acc += hist[v];
        if (acc >= lowTarget) {
          low = v;
          break;
        }
      }

      let high = 255;
      acc = 0;
      const highTarget = totalPixels * 0.92;
      for (let v = 0; v < 256; v++) {
        acc += hist[v];
        if (acc >= highTarget) {
          high = v;
          break;
        }
      }

      const range = Math.max(24, high - low);
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        let stretched = ((lum - low) / range) * 255;
        if (stretched < 0) stretched = 0;
        if (stretched > 255) stretched = 255;
        // Mild gamma boost to push light paper backgrounds toward pure white
        const val = Math.round(Math.pow(stretched / 255, 0.85) * 255);
        data[i] = val;
        data[i + 1] = val;
        data[i + 2] = val;
      }

      ctx.putImageData(imageData, 0, 0);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => reject(new Error("Could not load image for OCR preprocessing."));
    img.src = dataUrl;
  });
}

function formatTesseractStatus(rawStatus: string): string {
  const s = rawStatus.toLowerCase();
  if (s.includes("loading tesseract")) return "Starting built-in OCR engine...";
  if (s.includes("loading language")) return "Loading Hindi & English OCR models...";
  if (s.includes("initializing")) return "Preparing text recognizer...";
  if (s.includes("recognizing")) return "Reading register lines...";
  return "Processing register image...";
}

/**
 * Runs client-side OCR using Tesseract.js (Hindi + English) with no external AI API dependency.
 */
export async function runLocalRegisterOcr(
  dataUrl: string,
  options?: {
    lang?: LocalOcrLanguage;
    onProgress?: (info: LocalOcrProgress) => void;
  },
): Promise<LocalOcrResult> {
  const preferredLang: LocalOcrLanguage = options?.lang ?? "eng+hin";
  const onProgress = options?.onProgress;

  onProgress?.({ status: "Enhancing register photo contrast...", progress: 5 });
  const processedUrl = await preprocessImageForOcr(dataUrl);

  const { createWorker } = await import("tesseract.js");

  let usedLang: string = preferredLang;
  let fallbackNotice: string | undefined;

  const runWithLang = async (lang: string): Promise<string> => {
    const workerErrors: string[] = [];
    const worker = await createWorker(lang, 1, {
      workerPath: "/tesseract/worker.min.js",
      corePath: "/tesseract/core",
      workerBlobURL: false,
      errorHandler: (err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        workerErrors.push(msg);
      },
      logger: (m: { status?: string; progress?: number }) => {
        if (m.status) {
          onProgress?.({
            status: formatTesseractStatus(m.status),
            progress: Math.min(99, Math.round((m.progress ?? 0) * 100)),
          });
        }
      },
    });
    try {
      const result = await worker.recognize(processedUrl);
      if (workerErrors.length > 0 && !result.data.text?.trim()) {
        throw new Error(workerErrors[0]);
      }
      return result.data.text ?? "";
    } finally {
      await worker.terminate();
    }
  };

  let rawText = "";
  try {
    rawText = await runWithLang(preferredLang);
  } catch (err) {
    if (preferredLang !== "eng") {
      usedLang = "eng";
      fallbackNotice =
        "Hindi language pack could not be downloaded right now; scanned with English OCR instead.";
      try {
        rawText = await runWithLang("eng");
      } catch (engErr) {
        const msg = engErr instanceof Error ? engErr.message : String(engErr);
        if (msg.includes("Unexpected token") || msg.toLowerCase().includes("html")) {
          throw new Error(
            "Could not load offline OCR language files in this browser. Use Manual + Photo mode or Line Extractor below.",
          );
        }
        throw engErr;
      }
    } else {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("Unexpected token") || msg.toLowerCase().includes("html")) {
        throw new Error(
          "Could not load offline OCR language files in this browser. Use Manual + Photo mode or Line Extractor below.",
        );
      }
      throw err;
    }
  }

  onProgress?.({ status: "Extracting student fields...", progress: 100 });
  const rows = parseRegisterLinesToRows(rawText);

  return {
    rawText: rawText.trim(),
    rows,
    usedLang,
    fallbackNotice,
  };
}

function isHeaderOrNoiseLine(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length < 3) return true;
  if (/^[\s\-_=|+.,:;\\/\\*#•]+$/.test(trimmed)) return true;

  const lower = trimmed.toLowerCase();
  const headerHits = [
    "admission register",
    "pravesh panji",
    "प्रवेश पंजी",
    "student name",
    "father's name",
    "mother's name",
    "date of birth",
    "aadhaar",
    "previous school",
    "क्रम संख्या",
    "छात्र का नाम",
    "पिता का नाम",
    "जन्म तिथि",
  ].filter((kw) => lower.includes(kw)).length;

  const hasDigits = /\d{3,}/.test(trimmed);
  if (headerHits >= 2 && !hasDigits) return true;

  return false;
}

function extractYearFromDate(dateStr: string): number | null {
  const m4 = dateStr.match(/(\d{4})/);
  if (m4) return Number(m4[1]);
  const m2 = dateStr.match(/(\d{2})$/);
  if (m2) {
    const yy = Number(m2[1]);
    return yy >= 50 ? 1900 + yy : 2000 + yy;
  }
  return null;
}

function normalizeGenderToken(token: string): string | null {
  const lower = token.trim().toLowerCase();
  if (["male", "m", "boy", "बालक", "लड़का", "लडका", "पुरुष"].includes(lower)) return "Male";
  if (["female", "f", "girl", "बालिका", "लड़की", "लडकी", "स्त्री", "महिला"].includes(lower)) {
    return "Female";
  }
  if (["other", "transgender", "अन्य"].includes(lower)) return "Other";
  return null;
}

function normalizeCategoryToken(token: string): string | null {
  const lower = token.trim().toLowerCase().replace(/\./g, "");
  if (["gen", "general", "ur", "सामान्य"].includes(lower)) return "Gen";
  if (["obc", "bc", "bc-2", "bc2", "पिछड़ा", "पिछडा"].includes(lower)) return "OBC";
  if (["ebc", "bc-1", "bc1", "अति पिछड़ा", "अतिपिछड़ा"].includes(lower)) return "EBC";
  if (["sc", "अजा", "अनुसूचित जाति"].includes(lower)) return "SC";
  if (["st", "अजजा", "अनुसूचित जनजाति"].includes(lower)) return "ST";
  return null;
}

function parseKeyValueBlock(lines: string[]): DraftStudentRow | null {
  const row = createEmptyDraftRow();
  let matchedAny = false;

  for (const line of lines) {
    const m = line.match(/^([^:=]+?)[:=]\s*(.+)$/);
    if (!m) continue;
    const key = m[1].trim().toLowerCase();
    const val = m[2].trim();
    if (!val) continue;

    if (/(adm.*no|pravesh|प्रवेश\s*सं|sr\.?\s*no)/.test(key)) {
      row.admissionNo = val;
      matchedAny = true;
    } else if (/(pen|पी\.?ई\.?एन)/.test(key)) {
      row.penNo = val.replace(/\s+/g, "");
      matchedAny = true;
    } else if (/(adm.*date|प्रवेश\s*तिथि)/.test(key)) {
      row.admissionDate = val;
      matchedAny = true;
    } else if (/(student|name|छात्र|नाम)/.test(key) && !/father|mother|school|पिता|माता|विद्यालय/.test(key)) {
      row.studentName = val;
      matchedAny = true;
    } else if (/(father|पिता)/.test(key)) {
      row.fatherName = val;
      matchedAny = true;
    } else if (/(mother|माता)/.test(key)) {
      row.motherName = val;
      matchedAny = true;
    } else if (/(dob|birth|जन्म)/.test(key)) {
      row.dob = val;
      matchedAny = true;
    } else if (/(gender|sex|लिंग)/.test(key)) {
      row.gender = normalizeGenderToken(val) ?? val;
      matchedAny = true;
    } else if (/(cat|caste|वर्ग|जाति)/.test(key)) {
      row.category = normalizeCategoryToken(val) ?? val;
      matchedAny = true;
    } else if (/(aadhaar|aadhar|आधार)/.test(key)) {
      row.aadhaarNo = val.replace(/[\s-]+/g, "");
      matchedAny = true;
    } else if (/(mob|phone|contact|मोबाइल)/.test(key)) {
      row.mobileNo = val.replace(/[\s-]+/g, "");
      matchedAny = true;
    } else if (/(addr|village|gram|पता|ग्राम)/.test(key)) {
      row.address = val;
      matchedAny = true;
    } else if (/(prev|school|विद्यालय)/.test(key)) {
      row.previousSchool = val;
      matchedAny = true;
    }
  }

  return matchedAny ? row : null;
}

function parseSingleStudentLine(rawLine: string): DraftStudentRow | null {
  if (isHeaderOrNoiseLine(rawLine)) return null;

  const row = createEmptyDraftRow();
  let working = rawLine.trim();

  // Check if line uses explicit column separators (|, tab, or ;)
  const hasExplicitCols = /[|\t;]/.test(working);
  const rawCols = hasExplicitCols
    ? working.split(/[|\t;]+/).map((c) => c.trim())
    : working.split(/\s{2,}/).map((c) => c.trim());

  // 1. Extract 12-digit Aadhaar (supports spaced 4-4-4 or solid 12 digits)
  const aadhaarMatch = working.match(/\b(\d{4}[\s-]?\d{4}[\s-]?\d{4})\b/);
  if (aadhaarMatch) {
    const digits = aadhaarMatch[1].replace(/[\s-]+/g, "");
    if (digits.length === 12) {
      row.aadhaarNo = digits;
      working = working.replace(aadhaarMatch[0], " ");
    }
  }

  // 2. Extract 11-digit PEN number
  const penMatch = working.match(/\b(\d{11})\b/);
  if (penMatch) {
    row.penNo = penMatch[1];
    working = working.replace(penMatch[0], " ");
  }

  // 3. Extract 10-digit Mobile number (starting with 6-9)
  const mobileMatch = working.match(/(?:\+91[\s-]?)?\b([6-9]\d{9})\b/);
  if (mobileMatch) {
    row.mobileNo = mobileMatch[1];
    working = working.replace(mobileMatch[0], " ");
  }

  // 4. Extract Dates (DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, YYYY-MM-DD, DD/MM/YY)
  const dateMatches = Array.from(
    working.matchAll(/\b(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}[./-]\d{1,2}[./-]\d{1,2})\b/g),
  );
  const dates = dateMatches.map((m) => m[1]);
  for (const d of dates) {
    working = working.replace(d, " ");
  }

  if (dates.length >= 2) {
    const d0Year = extractYearFromDate(dates[0]);
    const d1Year = extractYearFromDate(dates[1]);
    if (d0Year !== null && d1Year !== null && d0Year !== d1Year) {
      // Earlier date is DOB, later date is Admission Date
      if (d0Year < d1Year) {
        row.dob = dates[0];
        row.admissionDate = dates[1];
      } else {
        row.admissionDate = dates[0];
        row.dob = dates[1];
      }
    } else {
      row.admissionDate = dates[0];
      row.dob = dates[1];
    }
  } else if (dates.length === 1) {
    const yr = extractYearFromDate(dates[0]);
    if (yr !== null && yr >= 2021) {
      row.admissionDate = dates[0];
    } else {
      row.dob = dates[0];
    }
  }

  // 5. Extract Gender & Category tokens cleanly
  const tokens = working.split(/\s+/).filter(Boolean);
  const remainingTokens: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const cleanTok = tok.replace(/^[,|;()[\]]+|[,|;()[\]]+$/g, "");
    if (!cleanTok) continue;

    // Leading admission number (first token if numeric like 104, 12/25, 01)
    if (i === 0 && !row.admissionNo && /^\d{1,6}(?:\/\d{1,4})?$/.test(cleanTok)) {
      row.admissionNo = cleanTok;
      continue;
    }

    if (!row.gender) {
      const g = normalizeGenderToken(cleanTok);
      if (g) {
        row.gender = g;
        continue;
      }
    }

    if (!row.category) {
      const c = normalizeCategoryToken(cleanTok);
      if (c) {
        row.category = c;
        continue;
      }
    }

    remainingTokens.push(cleanTok);
  }

  // 6. Populate text fields (Student, Father, Mother, Address, Prev School)
  if (hasExplicitCols || rawCols.length >= 3) {
    // Re-clean each original column by removing already-extracted numeric/date/gender/category tokens
    const textCols: string[] = [];
    for (let idx = 0; idx < rawCols.length; idx++) {
      let col = rawCols[idx];
      if (idx === 0 && row.admissionNo && col.trim() === row.admissionNo) continue;
      if (row.aadhaarNo) col = col.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "");
      if (row.penNo) col = col.replace(new RegExp(`\\b${row.penNo}\\b`, "g"), "");
      if (row.mobileNo) col = col.replace(new RegExp(`(?:\\+91[\\s-]?)?\\b${row.mobileNo}\\b`, "g"), "");
      for (const d of dates) col = col.replace(d, "");
      col = col.replace(/\s+/g, " ").trim();
      if (!col) continue;
      if (normalizeGenderToken(col) || normalizeCategoryToken(col)) continue;
      if (idx === 0 && !row.admissionNo && /^\d{1,6}(?:\/\d{1,4})?$/.test(col)) {
        row.admissionNo = col;
        continue;
      }
      textCols.push(col);
    }

    if (textCols[0]) row.studentName = textCols[0];
    if (textCols[1]) row.fatherName = textCols[1];
    if (textCols[2]) row.motherName = textCols[2];
    if (textCols[3]) row.address = textCols[3];
    if (textCols[4]) row.previousSchool = textCols[4];
  } else {
    const textRemainder = remainingTokens.join(" ").trim();
    if (textRemainder) {
      // Check for S/o, D/o, C/o, पुत्र, पुत्री pattern
      const relMatch = textRemainder.match(
        /^(.+?)\s+(?:s\/o|d\/o|c\/o|पुत्र|पुत्री|पिता)\s+(.+)$/i,
      );
      if (relMatch) {
        row.studentName = relMatch[1].trim();
        row.fatherName = relMatch[2].trim();
      } else if (textRemainder.includes(",")) {
        const parts = textRemainder.split(",").map((p) => p.trim()).filter(Boolean);
        row.studentName = parts[0] ?? "";
        row.fatherName = parts[1] ?? "";
        row.motherName = parts[2] ?? "";
        row.address = parts[3] ?? "";
        row.previousSchool = parts[4] ?? "";
      } else {
        row.studentName = textRemainder;
      }
    }
  }

  const hasUsefulData = Boolean(
    row.studentName ||
      row.admissionNo ||
      row.penNo ||
      row.aadhaarNo ||
      row.mobileNo ||
      row.fatherName,
  );

  return hasUsefulData ? row : null;
}

/**
 * Parses raw OCR output or manually pasted/typed register lines into structured DraftStudentRow[].
 * Supports:
 * - Delimited rows (|, Tab, ;, or multi-space columns)
 * - Freeform OCR lines
 * - Multi-line key-value blocks (Name: ..., Father: ..., PEN: ...) separated by blank lines
 */
export function parseRegisterLinesToRows(rawText: string): DraftStudentRow[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  // Check if input looks like key-value blocks (contains multiple "Key: Value" lines)
  const allLines = trimmed.split(/\r?\n/);
  const kvLineCount = allLines.filter((l) =>
    /^(?:adm|pen|student|name|father|mother|dob|gender|cat|aadhaar|mob|addr|prev|छात्र|पिता|माता|नाम|जन्म|आधार|मोबाइल)[^:=]*[:=]/i.test(
      l.trim(),
    ),
  ).length;

  if (kvLineCount >= 2) {
    const blocks = trimmed.split(/\r?\n\s*\r?\n/);
    const rows: DraftStudentRow[] = [];
    for (const block of blocks) {
      const parsed = parseKeyValueBlock(block.split(/\r?\n/));
      if (parsed) rows.push(parsed);
    }
    if (rows.length > 0) return rows;
  }

  const rows: DraftStudentRow[] = [];
  for (const line of allLines) {
    const parsed = parseSingleStudentLine(line);
    if (parsed) rows.push(parsed);
  }
  return rows;
}
