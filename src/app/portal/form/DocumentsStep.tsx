"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Eye, FileUp, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import { ACCEPT_DOCS, ACCEPT_PHOTO, DOC_TYPES, MAX_FILE_BYTES, type DocumentRow } from "@/lib/form-config";
import { StepCard, StepNav } from "./FormBits";
import { ReuploadPanel } from "./ReuploadPanel";
import { useAutosave } from "./useAutosave";

type Props = {
  applicantId: string;
  required: string[];
  documents: DocumentRow[];
  hasExperience: boolean;
  locked: boolean;
};

function DocCard({
  type,
  required,
  doc,
  locked,
  onUpload,
  onView,
}: {
  type: string;
  required: boolean;
  doc?: DocumentRow;
  locked: boolean;
  onUpload: (type: string, file: File) => Promise<string | null>;
  onView: (doc: DocumentRow) => void;
}) {
  const meta = DOC_TYPES[type];
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const status = doc?.status;
  const badge =
    status === "approved"
      ? { text: "Approved", cls: "bg-teal-50 text-teal-700" }
      : status === "reupload_requested"
        ? { text: "Re-upload needed", cls: "bg-red-50 text-red-700" }
        : doc
          ? { text: "Uploaded", cls: "bg-sky-50 text-sky-700" }
          : required
            ? { text: "Required", cls: "bg-amber-50 text-amber-800" }
            : { text: "Optional", cls: "bg-slate-100 text-slate-600" };

  return (
    <li className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${status === "reupload_requested" ? "border-red-200 bg-red-50/40" : "border-line"}`}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${doc && status !== "reupload_requested" ? "bg-teal-50 text-teal-700" : "bg-paper text-muted"}`}>
        {doc && status !== "reupload_requested" ? <CheckCircle2 className="h-5 w-5" aria-hidden /> : <FileUp className="h-5 w-5" aria-hidden />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-semibold text-navy-900">
          {meta?.label ?? type}
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}>{badge.text}</span>
        </p>
        {status === "reupload_requested" && doc?.review_note ? (
          <p className="mt-0.5 text-sm text-red-700">Admissions: {doc.review_note}</p>
        ) : (
          meta?.hint && <p className="mt-0.5 text-xs text-muted">{meta.hint}</p>
        )}
        {err && <p className="mt-1 text-xs font-medium text-red-600" role="alert">{err}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        {doc && (
          <button type="button" onClick={() => onView(doc)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-2 text-sm font-semibold text-navy-900 hover:bg-slate-50">
            <Eye className="h-4 w-4" aria-hidden /> View
          </button>
        )}
        {!locked && status !== "approved" && (
          <>
            <input
              ref={input}
              type="file"
              hidden
              accept={meta?.images ? ACCEPT_PHOTO : ACCEPT_DOCS}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setErr(null);
                setBusy(true);
                setErr(await onUpload(type, file));
                setBusy(false);
              }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => input.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : doc ? <RefreshCw className="h-4 w-4" aria-hidden /> : <FileUp className="h-4 w-4" aria-hidden />}
              {busy ? "Uploading…" : doc ? "Replace" : "Upload"}
            </button>
          </>
        )}
      </div>
    </li>
  );
}

export function DocumentsStep({ applicantId, required, documents, hasExperience, locked }: Props) {
  const { save, state, error, supabase } = useAutosave();
  const byType = new Map(documents.map((d) => [d.doc_type, d]));
  const optional = hasExperience && !required.includes("experience_certificate") ? ["experience_certificate"] : [];
  const missingCount = required.filter((t) => !byType.has(t) || byType.get(t)?.status === "reupload_requested").length;

  async function upload(type: string, file: File): Promise<string | null> {
    const meta = DOC_TYPES[type];
    const allowed = (meta?.images ? ACCEPT_PHOTO : ACCEPT_DOCS).split(",");
    if (!allowed.includes(file.type)) return meta?.images ? "Photo must be JPG or PNG." : "Use a PDF, JPG or PNG file.";
    if (file.size > MAX_FILE_BYTES) return "File is larger than 5 MB. Try a smaller scan or photo.";

    const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
    const path = `${applicantId}/${type}-${Date.now()}.${ext}`;
    const bucket = meta?.bucket ?? "documents";
    const sb = supabase();

    const up = await sb.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) return "Upload failed. Please try again.";

    const previous = byType.get(type);
    const ok = await save((s) =>
      s.from("documents").upsert(
        { applicant_id: applicantId, doc_type: type, file_path: `${bucket}/${path}`, status: "uploaded", review_note: null },
        { onConflict: "applicant_id,doc_type" },
      ),
    );
    if (!ok) {
      await sb.storage.from(bucket).remove([path]);
      return "Couldn't save the document. Please try again.";
    }
    if (previous) {
      const [b, ...rest] = previous.file_path.split("/");
      await sb.storage.from(b).remove([rest.join("/")]);
    }
    return null;
  }

  async function view(doc: DocumentRow) {
    const [bucket, ...rest] = doc.file_path.split("/");
    const { data } = await supabase().storage.from(bucket).createSignedUrl(rest.join("/"), 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  const flagged = locked ? documents.filter((d) => d.status === "reupload_requested") : [];

  return (
    <>
      {flagged.length > 0 && <ReuploadPanel applicantId={applicantId} docs={flagged} />}
      <StepCard
        step={5}
        title="Documents & photo"
        intro="PDF, JPG or PNG up to 5 MB each. A clear phone photo of each document is fine."
        state={state}
        error={error}
        locked={locked}
      >
        <p className={`mb-5 rounded-2xl p-4 text-sm font-medium ${missingCount ? "bg-amber-50 text-amber-900" : "bg-teal-50 text-teal-700"}`} role="status">
          {missingCount ? `${missingCount} required document${missingCount === 1 ? "" : "s"} still to upload.` : "All required documents uploaded."}
        </p>
        <ul className="space-y-3">
          {[...required, ...optional].map((t) => (
            <DocCard key={t} type={t} required={required.includes(t)} doc={byType.get(t)} locked={locked} onUpload={upload} onView={view} />
          ))}
        </ul>
        <div className="mt-6 flex gap-3 rounded-2xl bg-paper p-4 text-sm text-slate-700">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" aria-hidden />
          <p>
            On verification day, bring the originals plus <strong>4 sets of attested copies</strong> and <strong>12 recent passport-size photographs</strong>.
          </p>
        </div>
      </StepCard>
      <StepNav step={5} />
    </>
  );
}
