import {
  DEFAULT_CLASSES,
  DEFAULT_SESSIONS,
  type BackupPayload,
  type DraftStudentRow,
  type SchoolProfile,
  type StudentFields,
  type StudentRecord,
} from "../types/register";

const STORAGE_KEYS = {
  RECORDS: "pravesh_panji_records_v1",
  SESSIONS: "pravesh_panji_sessions_v1",
  CLASSES: "pravesh_panji_classes_v1",
  SCHOOL: "pravesh_panji_school_v1",
  ACTIVE_SELECTION: "pravesh_panji_active_selection_v1",
  DRAFT_ROWS: "pravesh_panji_draft_rows_v1",
} as const;

function safeGetItem(key: string): string | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota / iframe security errors gracefully
  }
}

function safeRemoveItem(key: string): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors gracefully
  }
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `rec_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function loadSessions(): string[] {
  const saved = safeParse<unknown>(safeGetItem(STORAGE_KEYS.SESSIONS), null);
  if (Array.isArray(saved) && saved.length > 0) {
    const clean = saved.filter((s): s is string => typeof s === "string" && s.trim().length > 0);
    if (clean.length > 0) return clean;
  }
  return [...DEFAULT_SESSIONS];
}

export function saveSessions(sessions: string[]): void {
  safeSetItem(STORAGE_KEYS.SESSIONS, JSON.stringify(sessions));
}

export function loadClasses(): string[] {
  const saved = safeParse<unknown>(safeGetItem(STORAGE_KEYS.CLASSES), null);
  if (Array.isArray(saved) && saved.length > 0) {
    const clean = saved.filter((c): c is string => typeof c === "string" && c.trim().length > 0);
    if (clean.length > 0) return clean;
  }
  return [...DEFAULT_CLASSES];
}

export function saveClasses(classes: string[]): void {
  safeSetItem(STORAGE_KEYS.CLASSES, JSON.stringify(classes));
}

export function loadDraftRows(): DraftStudentRow[] {
  const saved = safeParse<unknown>(safeGetItem(STORAGE_KEYS.DRAFT_ROWS), []);
  if (!Array.isArray(saved)) return [];
  return saved
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((obj) => {
      const str = (k: string): string =>
        typeof obj[k] === "string" ? obj[k] : obj[k] != null ? String(obj[k]) : "";
      return {
        tempId: str("tempId") || generateId(),
        admissionNo: str("admissionNo"),
        penNo: str("penNo"),
        admissionDate: str("admissionDate"),
        studentName: str("studentName"),
        fatherName: str("fatherName"),
        motherName: str("motherName"),
        dob: str("dob"),
        gender: str("gender"),
        category: str("category"),
        aadhaarNo: str("aadhaarNo"),
        mobileNo: str("mobileNo"),
        address: str("address"),
        previousSchool: str("previousSchool"),
      };
    });
}

export function saveDraftRows(rows: DraftStudentRow[]): void {
  if (rows.length === 0) {
    safeRemoveItem(STORAGE_KEYS.DRAFT_ROWS);
  } else {
    safeSetItem(STORAGE_KEYS.DRAFT_ROWS, JSON.stringify(rows));
  }
}

export function loadSchoolProfile(): SchoolProfile {
  const saved = safeParse<Partial<SchoolProfile>>(safeGetItem(STORAGE_KEYS.SCHOOL), {});
  return {
    schoolName: typeof saved.schoolName === "string" ? saved.schoolName : "",
    udiseCode: typeof saved.udiseCode === "string" ? saved.udiseCode : "",
  };
}

export function saveSchoolProfile(profile: SchoolProfile): void {
  safeSetItem(STORAGE_KEYS.SCHOOL, JSON.stringify(profile));
}

export function loadActiveSelection(
  sessions: string[],
  classes: string[],
): { session: string; className: string } {
  const saved = safeParse<{ session?: string; className?: string }>(
    safeGetItem(STORAGE_KEYS.ACTIVE_SELECTION),
    {},
  );
  const defaultSession = sessions.includes("2025-26") ? "2025-26" : sessions[0] ?? "2025-26";
  const defaultClass = classes.includes("Class 9") ? "Class 9" : classes[0] ?? "Class 9";
  return {
    session: saved.session && sessions.includes(saved.session) ? saved.session : defaultSession,
    className: saved.className && classes.includes(saved.className) ? saved.className : defaultClass,
  };
}

export function saveActiveSelection(session: string, className: string): void {
  safeSetItem(STORAGE_KEYS.ACTIVE_SELECTION, JSON.stringify({ session, className }));
}

function normalizeStudentRecord(raw: unknown): StudentRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const str = (k: string): string => (typeof obj[k] === "string" ? obj[k].trim() : obj[k] != null ? String(obj[k]).trim() : "");
  const session = str("session");
  const className = str("className");
  if (!session || !className) return null;

  const now = new Date().toISOString();
  return {
    id: str("id") || generateId(),
    session,
    className,
    admissionNo: str("admissionNo"),
    penNo: str("penNo"),
    admissionDate: str("admissionDate"),
    studentName: str("studentName"),
    fatherName: str("fatherName"),
    motherName: str("motherName"),
    dob: str("dob"),
    gender: str("gender"),
    category: str("category"),
    aadhaarNo: str("aadhaarNo"),
    mobileNo: str("mobileNo"),
    address: str("address"),
    previousSchool: str("previousSchool"),
    createdAt: str("createdAt") || now,
    updatedAt: str("updatedAt") || now,
  };
}

export function loadRecords(): StudentRecord[] {
  const saved = safeParse<unknown>(safeGetItem(STORAGE_KEYS.RECORDS), []);
  if (!Array.isArray(saved)) return [];
  return saved.map(normalizeStudentRecord).filter((r): r is StudentRecord => r !== null);
}

export function saveRecords(records: StudentRecord[]): void {
  safeSetItem(STORAGE_KEYS.RECORDS, JSON.stringify(records));
}

export function toStudentRecord(
  fields: StudentFields,
  session: string,
  className: string,
): StudentRecord {
  const now = new Date().toISOString();
  return {
    id: generateId(),
    session,
    className,
    admissionNo: fields.admissionNo.trim(),
    penNo: fields.penNo.trim(),
    admissionDate: fields.admissionDate.trim(),
    studentName: fields.studentName.trim(),
    fatherName: fields.fatherName.trim(),
    motherName: fields.motherName.trim(),
    dob: fields.dob.trim(),
    gender: fields.gender.trim(),
    category: fields.category.trim(),
    aadhaarNo: fields.aadhaarNo.trim(),
    mobileNo: fields.mobileNo.trim(),
    address: fields.address.trim(),
    previousSchool: fields.previousSchool.trim(),
    createdAt: now,
    updatedAt: now,
  };
}

export function parseBackupFile(rawText: string): BackupPayload {
  const cleanJson = rawText.replace(/^\uFEFF/, "").trim();
  const parsed = JSON.parse(cleanJson) as Record<string, unknown>;
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid backup file format.");
  }

  let rawRecords: unknown[] = [];
  if (Array.isArray(parsed.records)) {
    rawRecords = parsed.records;
  } else if (Array.isArray(parsed.students)) {
    rawRecords = parsed.students;
  } else if (Array.isArray(parsed)) {
    rawRecords = parsed;
  } else {
    throw new Error("Backup file does not contain a valid records list.");
  }

  const records = rawRecords
    .map(normalizeStudentRecord)
    .filter((r): r is StudentRecord => r !== null);

  if (rawRecords.length > 0 && records.length === 0) {
    throw new Error("Backup file records are missing required Session or Class fields.");
  }

  const parsedSessions = Array.isArray(parsed.sessions)
    ? parsed.sessions.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
    : [];
  const sessions = Array.from(
    new Set([
      ...(parsedSessions.length > 0 ? parsedSessions : DEFAULT_SESSIONS),
      ...records.map((r) => r.session),
    ]),
  );

  const parsedClasses = Array.isArray(parsed.classes)
    ? parsed.classes.filter((c): c is string => typeof c === "string" && c.trim().length > 0)
    : [];
  const classes = Array.from(
    new Set([
      ...(parsedClasses.length > 0 ? parsedClasses : DEFAULT_CLASSES),
      ...records.map((r) => r.className),
    ]),
  );

  const rawProfile = (parsed.schoolProfile && typeof parsed.schoolProfile === "object"
    ? parsed.schoolProfile
    : {}) as Record<string, unknown>;

  return {
    version: 1,
    exportedAt: typeof parsed.exportedAt === "string" ? parsed.exportedAt : new Date().toISOString(),
    schoolProfile: {
      schoolName: typeof rawProfile.schoolName === "string" ? rawProfile.schoolName : "",
      udiseCode: typeof rawProfile.udiseCode === "string" ? rawProfile.udiseCode : "",
    },
    sessions,
    classes,
    records,
  };
}
