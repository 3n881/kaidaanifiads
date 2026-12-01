// CLIENT-SAFE: legal-advice request form rules (page + API use the same checks).
import { cleanBuyerName, cleanIndianMobile } from "./buyer";
import { LOCALES, type Locale } from "./i18n";
import { isTopic, MODES, SLOTS, type Mode, type Slot, type Topic } from "./consult-copy";

export const DESCRIPTION_MIN = 10;
export const DESCRIPTION_MAX = 1000;

export type ConsultForm = {
  topic: Topic;
  name: string;
  phone: string;
  district: string;
  description: string;
  slot: Slot;
  mode: Mode;
  language: Locale;
  consent: boolean;
};
export type ConsultField = "name" | "phone" | "district" | "description" | "consent";

export function checkConsult(input: Partial<Record<keyof ConsultForm, unknown>>): { form: ConsultForm; bad: ConsultField[] } {
  const text = (v: unknown, max: number) => String(v ?? "").normalize("NFC").replace(/[ \t]+/g, " ").trim().slice(0, max);
  const district = text(input.district, 60);
  const description = text(input.description, DESCRIPTION_MAX);
  const form: ConsultForm = {
    topic: isTopic(input.topic) ? input.topic : "other",
    name: cleanBuyerName(input.name),
    phone: cleanIndianMobile(input.phone),
    district: (district.match(/\p{L}/gu)?.length ?? 0) >= 2 ? district : "",
    description: (description.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= DESCRIPTION_MIN ? description : "",
    slot: (SLOTS as readonly string[]).includes(String(input.slot)) ? (input.slot as Slot) : "morning",
    mode: (MODES as readonly string[]).includes(String(input.mode)) ? (input.mode as Mode) : "phone",
    language: (LOCALES as readonly string[]).includes(String(input.language)) ? (input.language as Locale) : "mr",
    consent: input.consent === true,
  };
  const bad: ConsultField[] = [];
  if (!form.name) bad.push("name");
  if (!form.phone) bad.push("phone");
  if (!form.district) bad.push("district");
  if (!form.description) bad.push("description");
  if (!form.consent) bad.push("consent");
  return { form, bad };
}
