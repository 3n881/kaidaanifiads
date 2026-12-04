// Browser only: loads Razorpay's checkout script once (same script the e-book Buy popup uses).
export type RazorpayCheckout = {
  open: () => void;
  on: (event: "payment.failed", handler: (response: { error?: { description?: string; reason?: string } }) => void) => void;
};
export type RazorpaySuccess = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };

const SRC = "https://checkout.razorpay.com/v1/checkout.js";

export function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if ((window as unknown as { Razorpay?: unknown }).Razorpay) return resolve(true);
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(true), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = SRC;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function openRazorpay(options: Record<string, unknown>): RazorpayCheckout | null {
  const Ctor = (window as unknown as { Razorpay?: new (o: Record<string, unknown>) => RazorpayCheckout }).Razorpay;
  if (!Ctor) return null;
  const checkout = new Ctor(options);
  checkout.open();
  return checkout;
}

/**
 * Razorpay refuses a checkout `description` over 255 BYTES ("the length must be
 * no more than 255"). Marathi letters take 3 bytes each, so a 115-letter title
 * (book #40, 285 bytes) broke the popup on 4 Dec. Cuts on whole letters and adds "…".
 */
export function razorpayDescription(text: string, maxBytes = 250): string {
  const enc = new TextEncoder();
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (enc.encode(clean).length <= maxBytes) return clean;
  const seg = typeof Intl !== "undefined" && "Segmenter" in Intl ? [...new Intl.Segmenter().segment(clean)].map((s) => s.segment) : Array.from(clean);
  let out = "";
  const room = maxBytes - enc.encode("…").length;
  for (const g of seg) {
    if (enc.encode(out + g).length > room) break;
    out += g;
  }
  return out.trimEnd() + "…";
}
