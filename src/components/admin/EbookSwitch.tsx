"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { setEbookOnSale } from "@/app/dashboard/actions";
import { isStaleAction, reloadForNewVersion } from "@/lib/stale-action";

/** Dashboard → Products: sell this book's e-book, or only its printed copy. */
export default function EbookSwitch({ id, title, on }: { id: number; title: string; on: boolean }) {
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const change = () =>
    startTransition(async () => {
      setNote(null);
      try {
        const result = await setEbookOnSale(id, !on);
        setNote({ ok: result.ok, text: result.message });
      } catch (error) {
        // Page loaded before a deploy → reload to get the new version.
        if (isStaleAction(error) && reloadForNewVersion()) return;
        setNote({ ok: false, text: "Not saved. Please try again." });
      }
    });

  return (
    <div className="flex shrink-0 flex-col gap-1 sm:w-44 sm:items-end">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={`Sell e-book: ${title}`}
        onClick={change}
        disabled={pending}
        className="inline-flex min-h-9 items-center gap-2 text-xs font-bold text-brand-800 disabled:opacity-60"
      >
        <span>E-book {on ? "ON" : "OFF"}</span>
        <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-green-600" : "bg-gray-300"}`}>
          <span className={`absolute left-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-white shadow transition-transform ${on ? "translate-x-5" : ""}`}>
            {pending && <Loader2 className="h-3 w-3 animate-spin text-brand-500" />}
          </span>
        </span>
      </button>
      <p role="status" className={`text-[11px] leading-snug sm:text-right ${note && !note.ok ? "font-semibold text-danger-600" : "text-brand-500"}`}>
        {note?.text ?? (on ? "E-book and printed copy" : "Printed copy only")}
      </p>
    </div>
  );
}
