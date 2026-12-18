import { GoogleGenAI } from "@google/genai";
import type { IncomingMessage, ServerResponse } from "node:http";

const DEFAULT_OCR_MODELS = ["gemini-3.5-flash-lite", "gemini-4-hydrogen"];

function getOcrModelCandidates(): string[] {
  const custom = process.env.GEMINI_OCR_MODEL?.trim();
  if (!custom) return DEFAULT_OCR_MODELS;
  const list = custom
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return Array.from(new Set([...list, ...DEFAULT_OCR_MODELS]));
}

const OCR_SYSTEM_INSTRUCTION = `You are an expert OCR data-entry specialist for Indian school admission registers (Pravesh Panji / प्रवेश पंजी).
Your job is to inspect the provided photo of a handwritten or printed school admission register page and extract EVERY student row accurately into structured JSON.

Rules:
1. Extract all visible student rows in top-to-bottom order. Do not skip rows and not invent rows.
2. Registers may be in Hindi (Devanagari), English, or bilingual mixed script. Preserve names, village/address, and previous school names accurately in the script written on the register without transliterating unnecessarily unless clearly written in English.
3. Map register columns accurately even if column headers are abbreviated, handwritten, or in Hindi:
   - admissionNo: Admission / Pravesh Sankhya / Sr. No. (प्रवेश संख्या / क्रमांक)
   - penNo: Permanent Education Number (PEN / PEN No. / UDISE PEN / पी.ई.एन. सं. / पेन नंबर — typically an 11-digit student ID if visible), else "".
   - admissionDate: Date of Admission (प्रवेश तिथि / दिनांक)
   - studentName: Student's Name (छात्र / छात्रा का नाम)
   - fatherName: Father's Name (पिता का नाम)
   - motherName: Mother's Name (माता का नाम)
   - dob: Date of Birth (जन्म तिथि)
   - gender: Normalize to "Male", "Female", or "Other" when clear (e.g., बालक/लड़का/M/Boy -> "Male", बालिका/लड़की/F/Girl -> "Female"). Leave "" if blank or unreadable.
   - category: Normalize to "Gen", "OBC", "EBC", "SC", or "ST" when clear (e.g., सामान्य/UR -> "Gen", पिछड़ा/BC -> "OBC", अति पिछड़ा -> "EBC", अनुसूचित जाति/अ.जा. -> "SC", अनुसूचित जनजाति/अ.ज.जा. -> "ST"). If another label is explicitly written, preserve it cleanly; if blank, use "".
   - aadhaarNo: 12-digit Aadhaar Number if visible (strip spaces/dashes or keep clean digits), else "".
   - mobileNo: Mobile/Phone Number if visible, else "".
   - address: Village / Mohalla / Full Address (ग्राम / पता).
   - previousSchool: Previous School Name if visible (पूर्व विद्यालय का नाम), else "".
4. If a cell is empty, dash (-), or ditto ("), resolve ditto marks from the row immediately above only when clearly a ditto mark (e.g. " or Do) for Father/Address/Date; otherwise return "" for empty cells.
5. Never hallucinate digits for PEN, Aadhaar, or Mobile if unreadable—return "" instead.`;

const OCR_RESPONSE_SCHEMA = {
  type: "array" as const,
  items: {
    type: "object" as const,
    properties: {
      admissionNo: { type: "string" as const, description: "Admission / Pravesh Sankhya" },
      penNo: { type: "string" as const, description: "Permanent Education Number (PEN) if visible, else empty string" },
      admissionDate: { type: "string" as const, description: "Date of Admission" },
      studentName: { type: "string" as const, description: "Student's Full Name" },
      fatherName: { type: "string" as const, description: "Father's Name" },
      motherName: { type: "string" as const, description: "Mother's Name" },
      dob: { type: "string" as const, description: "Date of Birth" },
      gender: { type: "string" as const, description: "Male, Female, Other, or empty string" },
      category: { type: "string" as const, description: "Gen, OBC, EBC, SC, ST, or empty string" },
      aadhaarNo: { type: "string" as const, description: "Aadhaar Number if visible, else empty string" },
      mobileNo: { type: "string" as const, description: "Mobile Number if visible, else empty string" },
      address: { type: "string" as const, description: "Village / Address" },
      previousSchool: { type: "string" as const, description: "Previous School Name if visible, else empty string" },
    },
    required: [
      "admissionNo",
      "penNo",
      "admissionDate",
      "studentName",
      "fatherName",
      "motherName",
      "dob",
      "gender",
      "category",
      "aadhaarNo",
      "mobileNo",
      "address",
      "previousSchool",
    ],
  },
};

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function sanitizeRow(raw: unknown) {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const str = (key: string): string => {
    const val = obj[key];
    return typeof val === "string" ? val.trim() : val != null ? String(val).trim() : "";
  };
  return {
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
}

function parseJsonArrayFromOutput(text: string | undefined) {
  if (!text) return [];
  let cleaned = text.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("[");
    const end = cleaned.lastIndexOf("]");
    if (start !== -1 && end > start) {
      parsed = JSON.parse(cleaned.slice(start, end + 1));
    } else {
      throw new Error("Model response was not valid JSON.");
    }
  }
  if (!Array.isArray(parsed)) {
    throw new Error("Model response was not a JSON array.");
  }
  return parsed.map(sanitizeRow);
}

function getErrorStatus(err: unknown): number | undefined {
  if (err && typeof err === "object") {
    const rec = err as Record<string, unknown>;
    if (typeof rec.status === "number") return rec.status;
    if (typeof rec.code === "number") return rec.code;
  }
  return undefined;
}

async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === "object") {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === "string") {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
): Promise<void> {
  if (req.method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed. Use POST." });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    sendJson(res, 500, {
      error:
        "GEMINI_API_KEY is not set on Vercel. Add GEMINI_API_KEY in Vercel Project Settings > Environment Variables and redeploy.",
    });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: "Invalid JSON request payload." });
    return;
  }

  if (typeof body.imageBase64 !== "string" || !body.imageBase64.trim()) {
    sendJson(res, 400, { error: "Missing register image data." });
    return;
  }

  const rawMime = typeof body.mimeType === "string" ? body.mimeType.trim() : "image/jpeg";
  if (!rawMime.startsWith("image/")) {
    sendJson(res, 400, {
      error: "Invalid file type. Please upload an image (JPEG, PNG, or WebP).",
    });
    return;
  }

  const base64Data = body.imageBase64.includes(",")
    ? body.imageBase64.split(",")[1] ?? ""
    : body.imageBase64;

  if (!base64Data) {
    sendJson(res, 400, { error: "Image payload is empty." });
    return;
  }

  const session = typeof body.session === "string" ? body.session.trim() : "";
  const className = typeof body.className === "string" ? body.className.trim() : "";

  const ai = new GoogleGenAI({ apiKey });

  try {
    const candidates = getOcrModelCandidates();
    let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;
    let usedModel = candidates[0];
    let lastModelErr: unknown = null;

    for (const candidateModel of candidates) {
      try {
        usedModel = candidateModel;
        const isGemini4 = candidateModel.startsWith("gemini-4-");
        interaction = await ai.interactions.create({
          model: candidateModel,
          system_instruction: OCR_SYSTEM_INSTRUCTION,
          input: [
            {
              type: "image",
              mime_type: rawMime,
              data: base64Data,
            },
            {
              type: "text",
              text: `Scan this school admission register page${session ? ` for Academic Session ${session}` : ""}${className ? `, ${className}` : ""}. Extract every student row into the exact JSON array schema.`,
            },
          ],
          ...(isGemini4 ? { generation_config: { thinking_level: "low" as const } } : {}),
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: OCR_RESPONSE_SCHEMA,
          },
          store: false,
        });
        break;
      } catch (modelErr) {
        lastModelErr = modelErr;
        const status = getErrorStatus(modelErr);
        const msg = modelErr instanceof Error ? modelErr.message.toLowerCase() : "";
        const canFallback =
          status === 404 ||
          status === 429 ||
          status === 503 ||
          msg.includes("not_found") ||
          msg.includes("no longer available");
        if (!canFallback) {
          throw modelErr;
        }
      }
    }

    if (!interaction) {
      throw lastModelErr ?? new Error("All configured Gemini OCR models failed.");
    }

    const rows = parseJsonArrayFromOutput(interaction.output_text);
    sendJson(res, 200, { rows, model: usedModel });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to scan register image.";
    const status = getErrorStatus(err);

    if (status === 400 || message.includes("API_KEY_INVALID")) {
      sendJson(res, 400, {
        error: "Gemini API rejected the request or API key. Check GEMINI_API_KEY in Vercel Environment Variables.",
      });
      return;
    }
    if (status === 403 || message.includes("PERMISSION_DENIED")) {
      sendJson(res, 403, {
        error: "Permission denied by Gemini API. Please verify GEMINI_API_KEY in Vercel Environment Variables.",
      });
      return;
    }
    if (status === 429 || message.includes("RESOURCE_EXHAUSTED")) {
      sendJson(res, 429, {
        error: "Rate limit reached on Gemini API. Please wait a moment and try again.",
      });
      return;
    }
    sendJson(res, 500, {
      error: message || "Unable to extract register rows. Please try a clearer photo.",
    });
  }
}
