export interface StudentFields {
  admissionNo: string;
  penNo: string;
  admissionDate: string;
  studentName: string;
  fatherName: string;
  motherName: string;
  dob: string;
  gender: string;
  category: string;
  aadhaarNo: string;
  mobileNo: string;
  address: string;
  previousSchool: string;
}

export interface DraftStudentRow extends StudentFields {
  tempId: string;
}

export interface StudentRecord extends StudentFields {
  id: string;
  session: string;
  className: string;
  createdAt: string;
  updatedAt: string;
}

export interface SchoolProfile {
  schoolName: string;
  udiseCode: string;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  schoolProfile: SchoolProfile;
  sessions: string[];
  classes: string[];
  records: StudentRecord[];
}

export const DEFAULT_SESSIONS: string[] = ["2024-25", "2025-26", "2026-27"];

export const DEFAULT_CLASSES: string[] = ["Class 9", "Class 11"];

export const GENDER_OPTIONS = ["Male", "Female", "Other"] as const;
export const CATEGORY_OPTIONS = ["Gen", "OBC", "EBC", "SC", "ST"] as const;

export interface FieldMeta {
  key: keyof StudentFields;
  labelEn: string;
  labelHi: string;
  placeholder: string;
  mono?: boolean;
  type?: "text" | "select";
  options?: readonly string[];
  widthClass?: string;
}

export const STUDENT_FIELD_META: FieldMeta[] = [
  {
    key: "admissionNo",
    labelEn: "Admission No.",
    labelHi: "प्रवेश सं.",
    placeholder: "e.g. 1042",
    mono: true,
    widthClass: "min-w-[110px]",
  },
  {
    key: "penNo",
    labelEn: "PEN No.",
    labelHi: "पी.ई.एन. सं.",
    placeholder: "11-digit PEN",
    mono: true,
    widthClass: "min-w-[135px]",
  },
  {
    key: "admissionDate",
    labelEn: "Adm. Date",
    labelHi: "प्रवेश तिथि",
    placeholder: "DD/MM/YYYY",
    mono: true,
    widthClass: "min-w-[120px]",
  },
  {
    key: "studentName",
    labelEn: "Student Name",
    labelHi: "छात्र का नाम",
    placeholder: "Full name",
    widthClass: "min-w-[175px]",
  },
  {
    key: "fatherName",
    labelEn: "Father's Name",
    labelHi: "पिता का नाम",
    placeholder: "Father's name",
    widthClass: "min-w-[165px]",
  },
  {
    key: "motherName",
    labelEn: "Mother's Name",
    labelHi: "माता का नाम",
    placeholder: "Mother's name",
    widthClass: "min-w-[165px]",
  },
  {
    key: "dob",
    labelEn: "Date of Birth",
    labelHi: "जन्म तिथि",
    placeholder: "DD/MM/YYYY",
    mono: true,
    widthClass: "min-w-[120px]",
  },
  {
    key: "gender",
    labelEn: "Gender",
    labelHi: "लिंग",
    placeholder: "Select",
    type: "select",
    options: GENDER_OPTIONS,
    widthClass: "min-w-[105px]",
  },
  {
    key: "category",
    labelEn: "Category",
    labelHi: "वर्ग",
    placeholder: "Select",
    type: "select",
    options: CATEGORY_OPTIONS,
    widthClass: "min-w-[95px]",
  },
  {
    key: "aadhaarNo",
    labelEn: "Aadhaar No.",
    labelHi: "आधार सं.",
    placeholder: "12 digits",
    mono: true,
    widthClass: "min-w-[140px]",
  },
  {
    key: "mobileNo",
    labelEn: "Mobile No.",
    labelHi: "मोबाइल सं.",
    placeholder: "10 digits",
    mono: true,
    widthClass: "min-w-[125px]",
  },
  {
    key: "address",
    labelEn: "Village / Address",
    labelHi: "ग्राम / पता",
    placeholder: "Village, Post, District",
    widthClass: "min-w-[190px]",
  },
  {
    key: "previousSchool",
    labelEn: "Previous School",
    labelHi: "पूर्व विद्यालय",
    placeholder: "Optional",
    widthClass: "min-w-[175px]",
  },
];

export function createEmptyDraftRow(): DraftStudentRow {
  return {
    tempId: crypto.randomUUID ? crypto.randomUUID() : `row_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    admissionNo: "",
    penNo: "",
    admissionDate: "",
    studentName: "",
    fatherName: "",
    motherName: "",
    dob: "",
    gender: "",
    category: "",
    aadhaarNo: "",
    mobileNo: "",
    address: "",
    previousSchool: "",
  };
}
