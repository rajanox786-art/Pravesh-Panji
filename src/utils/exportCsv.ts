import type { BackupPayload, SchoolProfile, StudentRecord } from "../types/register";

function escapeCsvCell(value: string): string {
  const clean = value ?? "";
  if (/[",\r\n]/.test(clean)) {
    return `"${clean.replace(/"/g, '""')}"`;
  }
  return clean;
}

export function exportRecordsToCsv(
  records: StudentRecord[],
  sessionFilter: string,
  classFilter: string,
  schoolProfile?: SchoolProfile,
): void {
  const headers = [
    "Session",
    "Class",
    "Admission No (प्रवेश सं.)",
    "PEN No (पी.ई.एन. सं.)",
    "Admission Date (प्रवेश तिथि)",
    "Student Name (छात्र का नाम)",
    "Father's Name (पिता का नाम)",
    "Mother's Name (माता का नाम)",
    "Date of Birth (जन्म तिथि)",
    "Gender (लिंग)",
    "Category (वर्ग)",
    "Aadhaar No (आधार सं.)",
    "Mobile No (मोबाइल सं.)",
    "Village / Address (ग्राम / पता)",
    "Previous School (पूर्व विद्यालय)",
  ];

  const lines: string[] = [];

  if (schoolProfile?.schoolName) {
    const titleParts = [schoolProfile.schoolName];
    if (schoolProfile.udiseCode) {
      titleParts.push(`UDISE: ${schoolProfile.udiseCode}`);
    }
    lines.push(escapeCsvCell(titleParts.join(" — ")));
  }

  lines.push(headers.map(escapeCsvCell).join(","));

  for (const rec of records) {
    const row = [
      rec.session,
      rec.className,
      rec.admissionNo,
      rec.penNo,
      rec.admissionDate,
      rec.studentName,
      rec.fatherName,
      rec.motherName,
      rec.dob,
      rec.gender,
      rec.category,
      rec.aadhaarNo,
      rec.mobileNo,
      rec.address,
      rec.previousSchool,
    ];
    lines.push(row.map(escapeCsvCell).join(","));
  }

  const csvContent = "\uFEFF" + lines.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });

  const sessionSlug = sessionFilter === "ALL" ? "All_Sessions" : sessionFilter.replace(/[^a-zA-Z0-9_-]/g, "_");
  const classSlug = classFilter === "ALL" ? "All_Classes" : classFilter.replace(/\s+/g, "_").replace(/[^a-zA-Z0-9_-]/g, "");
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `Pravesh_Panji_${sessionSlug}_${classSlug}_${dateStamp}.csv`;

  triggerBlobDownload(blob, filename);
}

export function exportBackupJson(payload: BackupPayload): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(blob, `Pravesh_Panji_Backup_${dateStamp}.json`);
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
