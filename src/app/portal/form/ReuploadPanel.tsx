"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { FileUp, Loader2, TriangleAlert } from "lucide-react";
import { ACCEPT_DOCS, ACCEPT_PHOTO, DOC_TYPES, MAX_FILE_BYTES, type DocumentRow } from "@/lib/form-config";
import { createClient } from "@/lib/supabase/client";

/** Shown after submission when admissions asked for a document again. Lives outside the locked form. */
export function ReuploadPanel({ applicantId, docs }: { applicantId: string; docs: DocumentRow[] }) {
  return (
    <section className="mb-6 rounded-3xl border-2 border-red-200 bg-red-50/60 p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold text-red-900">
        <TriangleAlert className="h-5 w-5" aria-hidden /> Admissions asked you to re-upload {docs.length === 1 ? "a document" : `${docs.length} documents`}
      </h2>
      <p className="mt-1 text-sm text-red-900/80">The rest of your form stays locked. Upload a clearer or corrected file for each item below.</p>
      <ul className="mt-4 space-y-3">
        {docs.map((d) => (
          <ReuploadRow key={d.doc_type} applicantId={applicantId} doc={d} />
        ))}
      </ul>
    </section>
  );
}

function ReuploadRow({ applicantId, doc }: { applicantId: string; doc: DocumentRow }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const meta = DOC_TYPES[doc.doc_type];

  async function upload(file: File) {
    const allowed = (meta?.images ? ACCEPT_PHOTO : ACCEPT_DOCS).split(",");
    if (!allowed.includes(file.type)) return setErr(meta?.images ? "Photo must be JPG or PNG." : "Use a PDF, JPG or PNG file.");
    if (file.size > MAX_FILE_BYTES) return setErr("File is larger than 5 MB.");
    setErr(null);
    setBusy(true);
    const sb = createClient();
    const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
    const bucket = meta?.bucket ?? "documents";
    const path = `${applicantId}/${doc.doc_type}-${Date.now()}.${ext}`;
    const up = await sb.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) {
      setBusy(false);
      return setErr("Upload failed. Please try again.");
    }
    const { error } = await sb.rpc("reupload_my_document", { p_doc_type: doc.doc_type, p_file_path: `${bucket}/${path}` });
    setBusy(false);
    if (error) return setErr("Couldn't save the new file. Please try again or WhatsApp the admission office.");
    router.refresh();
  }

  return (
    <li className="flex flex-col gap-3 rounded-2xl bg-white p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-navy-900">{meta?.label ?? doc.doc_type}</p>
        {doc.review_note && <p className="text-sm text-red-700">Admissions: {doc.review_note}</p>}
        {err && <p role="alert" className="mt-1 text-xs font-medium text-red-600">{err}</p>}
      </div>
      <input
        ref={input}
        type="file"
        hidden
        accept={meta?.images ? ACCEPT_PHOTO : ACCEPT_DOCS}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) upload(f);
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <FileUp className="h-4 w-4" aria-hidden />}
        {busy ? "Uploading…" : "Upload new file"}
      </button>
    </li>
  );
}
