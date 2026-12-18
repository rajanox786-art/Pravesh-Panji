import { X, Save } from "lucide-react";
import { useState } from "react";
import {
  STUDENT_FIELD_META,
  type StudentFields,
  type StudentRecord,
} from "../types/register";

interface EditStudentModalProps {
  record: StudentRecord;
  sessions: string[];
  classes: string[];
  onSave: (updated: StudentRecord) => void;
  onClose: () => void;
}

export function EditStudentModal({
  record,
  sessions,
  classes,
  onSave,
  onClose,
}: EditStudentModalProps) {
  const [form, setForm] = useState<StudentRecord>({ ...record });

  const handleFieldChange = (key: keyof StudentFields, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...form,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-student-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[92dvh] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2 id="edit-student-title" className="text-base font-display font-semibold text-slate-900">
              Edit Student Record · <span lang="hi">छात्र विवरण सुधारें</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {form.session} · {form.className}
              {form.admissionNo ? ` · Adm. #${form.admissionNo}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pb-3 border-b border-slate-200">
            <div>
              <label htmlFor="edit-session" className="block text-xs font-medium text-slate-700 mb-1">
                Session · <span lang="hi">सत्र</span>
              </label>
              <select
                id="edit-session"
                value={form.session}
                onChange={(e) => setForm((prev) => ({ ...prev, session: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                {sessions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
                {form.session && !sessions.includes(form.session) && (
                  <option value={form.session}>{form.session}</option>
                )}
              </select>
            </div>
            <div>
              <label htmlFor="edit-class" className="block text-xs font-medium text-slate-700 mb-1">
                Class · <span lang="hi">कक्षा</span>
              </label>
              <select
                id="edit-class"
                value={form.className}
                onChange={(e) => setForm((prev) => ({ ...prev, className: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                {classes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                {form.className && !classes.includes(form.className) && (
                  <option value={form.className}>{form.className}</option>
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {STUDENT_FIELD_META.map((field) => {
              const isWide = field.key === "address" || field.key === "previousSchool";
              return (
                <div key={field.key} className={isWide ? "sm:col-span-2" : ""}>
                  <label
                    htmlFor={`edit-field-${field.key}`}
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    {field.labelEn} · <span lang="hi" className="text-slate-500">{field.labelHi}</span>
                  </label>
                  {field.type === "select" && field.options ? (
                    <select
                      id={`edit-field-${field.key}`}
                      value={form[field.key]}
                      onChange={(e) => handleFieldChange(field.key, e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    >
                      <option value="">-- Select --</option>
                      {field.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                      {form[field.key] && !field.options.includes(form[field.key]) && (
                        <option value={form[field.key]}>{form[field.key]}</option>
                      )}
                    </select>
                  ) : (
                    <input
                      id={`edit-field-${field.key}`}
                      type="text"
                      value={form[field.key]}
                      onChange={(e) => handleFieldChange(field.key, e.target.value)}
                      placeholder={field.placeholder}
                      className={`w-full min-h-[44px] px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 ${
                        field.mono ? "font-mono tabular-nums" : ""
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 inline-flex items-center gap-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
