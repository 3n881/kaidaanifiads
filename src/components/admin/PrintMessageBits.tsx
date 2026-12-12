"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, MessageCircle, Send } from "lucide-react";
import { resendPrintMessageAction, sendPrintConfirmToAllAction } from "@/app/dashboard/actions";

const ist = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** One printed order: which buyer WhatsApp messages went out, with Send again. */
export function PrintWhatsAppStatus({ id, status, confirmAt, dispatchAt, on }: {
  id: string;
  status: string;
  confirmAt: string | null;
  dispatchAt: string | null;
  on: { confirm: boolean; dispatch: boolean };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  if (!on.confirm && !on.dispatch) return null;
  // Confirmation: paid online, or COD placed. Dispatch: once shipped.
  const wantsConfirm = on.confirm && ["paid", "cod_pending", "confirmed", "shipped", "delivered"].includes(status);
  const wantsDispatch = on.dispatch && ["shipped", "delivered"].includes(status);
  if (!wantsConfirm && !wantsDispatch) return null;

  const send = (kind: "confirm" | "dispatch") =>
    start(async () => {
      const result = await resendPrintMessageAction(id, kind);
      setNote(result.message ?? "");
      if (result.ok) router.refresh();
    });

  const line = (label: string, at: string | null, kind: "confirm" | "dispatch") => (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {at ? <CheckCircle2 className="h-3.5 w-3.5 text-green-600" aria-hidden="true" /> : <MessageCircle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />}
      <span className={at ? "text-green-800" : "text-amber-800"}>
        {label}: {at ? `sent ${ist(at)}` : "not sent"}
      </span>
      <button type="button" disabled={pending} onClick={() => send(kind)} className="rounded-md bg-white px-2 py-0.5 font-bold text-brand-teal ring-1 ring-brand-100 disabled:opacity-60">
        {at ? "Send again" : "Send now"}
      </button>
    </li>
  );

  return (
    <div className="rounded-xl border border-green-100 bg-green-50/50 p-2.5 text-[11px]">
      <ul className="space-y-1.5">
        {wantsConfirm && line("WhatsApp order confirmation", confirmAt, "confirm")}
        {wantsDispatch && line("WhatsApp dispatch update", dispatchAt, "dispatch")}
      </ul>
      {pending && <Loader2 className="mt-1 h-3.5 w-3.5 animate-spin text-brand-500" aria-label="Sending" />}
      {note && <p className="mt-1 font-semibold text-brand-700">{note}</p>}
    </div>
  );
}

/** Top of the Printed page: templates on/off, and the one-time send to existing orders. */
export function PrintWhatsAppPanel({ on, due }: { on: { confirm: boolean; dispatch: boolean }; due: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");

  if (!on.confirm && !on.dispatch) {
    return (
      <p className="mb-4 flex items-start gap-2 rounded-2xl border border-brand-100 bg-white p-3 text-xs text-brand-600">
        <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" aria-hidden="true" />
        WhatsApp messages to printed-book buyers (order confirmation, dispatch update) are off until the Interakt templates are approved and switched on.
      </p>
    );
  }

  const sendAll = () => {
    if (!window.confirm(`Send the WhatsApp order confirmation to ${due} existing orders that haven't had it?`)) return;
    start(async () => {
      const result = await sendPrintConfirmToAllAction();
      setNote(result.message ?? "");
      router.refresh();
    });
  };

  return (
    <div className="mb-4 rounded-2xl border border-green-200 bg-green-50/70 p-3 text-xs text-green-900 sm:p-4">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-bold">
        <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp to buyers:
        <span>order confirmation {on.confirm ? "on ✓" : "off"}</span>·<span>dispatch update {on.dispatch ? "on ✓" : "off"}</span>
      </p>
      {on.confirm && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span>
            {due ? (
              <>
                <b>{due}</b> orders still without the confirmation message.
              </>
            ) : (
              "Every order has the confirmation message."
            )}
          </span>
          {due > 0 && (
            <button type="button" disabled={pending} onClick={sendAll} className="inline-flex items-center gap-1.5 rounded-lg bg-green-700 px-3 py-1.5 font-bold text-white disabled:opacity-60">
              {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Send className="h-3.5 w-3.5" aria-hidden="true" />} Send to all {due}
            </button>
          )}
        </div>
      )}
      {note && <p className="mt-2 font-semibold">{note}</p>}
    </div>
  );
}
