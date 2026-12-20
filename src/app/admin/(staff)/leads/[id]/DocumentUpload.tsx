"use client";

import { useRef, useState, useTransition } from "react";
import { FileUp, RefreshCw } from "lucide-react";
import { ACCEPT_DOCS, ACCEPT_PHOTO, DOC_TYPES, MAX_FILE_BYTES } from "@/lib/form-config";
import { createClient } from "@/lib/supabase/client";
import { saveDocument } from "../actions";

/** Upload or replace one document on the applicant's behalf. */
export function DocumentUpload({ applicantId, type, status }: { applicantId: string; type: string; status?: "uploaded" | "approved" | "reupload_requested" }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const meta = DOC_TYPES[type];
  if (!meta) return null;
  const accept = meta.images ? ACCEPT_PHOTO : ACCEPT_DOCS;
  const Icon = status ? RefreshCw : FileUp;

  const upload = (file: File) => {
    if (!accept.split(",").includes(file.type)) return setError(meta.images ? "Photo must be JPG or PNG." : "Use a PDF, JPG or PNG file.");
    if (file.size > MAX_FILE_BYTES) return setError("File is larger than 5 MB. Try a smaller scan or photo.");
    if (status === "approved" && !window.confirm(`${meta.label} is already approved. Replace it? The new file will need approving again.`)) return;
    setError(null);
    start(async () => {
      const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
      const path = `${applicantId}/${type}-${Date.now()}.${ext}`;
      const up = await createClient().storage.from(meta.bucket).upload(path, file, { contentType: file.type, upsert: false });
      if (up.error) return setError("Upload failed. Please try again.");
      const res = await saveDocument({ id: applicantId, type, path: `${meta.bucket}/${path}` });
      setError(res.ok ? null : res.error);
    });
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        aria-label={`File for ${meta.label}`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) upload(file);
        }}
      />
      <button
        type="button"
        disabled={pending}
        onClick={() => input.current?.click()}
        aria-label={`${status ? "Replace" : "Upload"} ${meta.label}`}
        className="inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1 text-xs font-semibold text-navy-900 hover:bg-slate-50 disabled:opacity-50"
      >
        <Icon className={`h-3.5 w-3.5 ${pending ? "animate-spin" : ""}`} aria-hidden /> {pending ? "Uploading…" : status ? "Replace" : "Upload"}
      </button>
      {error && <p role="alert" className="w-full text-xs text-red-700">{error}</p>}
    </>
  );
}
