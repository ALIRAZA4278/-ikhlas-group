"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * Runs a save function, then refreshes server-side progress (stepper, % complete, stage).
 * Saves are serialised so fast blurs never overwrite each other out of order.
 */
export function useAutosave() {
  const router = useRouter();
  const [state, setState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null);
  const supabase = () => (supabaseRef.current ??= createClient());

  const save = useCallback(
    (fn: (sb: ReturnType<typeof createClient>) => PromiseLike<{ error: { message: string; code?: string } | null }>) => {
      setState("saving");
      const run = queue.current.then(async () => {
        const sb = supabase();
        const { error: err } = await fn(sb);
        if (err) {
          setState("error");
          setError(err.code === "23505" ? "That value is already used by another application." : "Couldn't save — check your connection and try again.");
          return false;
        }
        await sb.rpc("refresh_my_progress");
        setError(null);
        setState("saved");
        router.refresh();
        return true;
      });
      queue.current = run.catch(() => undefined);
      return run;
    },
    [router],
  );

  return { save, state, error, supabase };
}
