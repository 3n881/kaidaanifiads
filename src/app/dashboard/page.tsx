import type { Metadata } from "next";
import SalesOverviewView from "@/components/admin/SalesOverviewView";
import { getAdminProducts, getStoreSettings } from "@/lib/admin";
import { getOnboardingProgress } from "@/lib/onboarding";
import { getSalesOverview, OVERVIEW_PERIODS, SALES_START } from "@/lib/sales";

export const metadata: Metadata = { title: "Store overview", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const p = (await searchParams).p;
  // ?p=yesterday|week|month|all — Today when missing (owner, 12 Dec: one period at a time).
  const period = OVERVIEW_PERIODS.find((x) => x === (Array.isArray(p) ? p[0] : p)) ?? "today";
  const [sales, products, settings] = await Promise.all([getSalesOverview(), getAdminProducts(), getStoreSettings()]);
  // Only the business details the client still has to give (approver, disclaimer…);
  // the old integration/content/approval tick-boxes stay on the Launch page.
  const setupWaiting = getOnboardingProgress(settings, products).items.find((i) => i.key === "business")?.missing ?? [];
  return <SalesOverviewView sales={sales} products={products} setupWaiting={setupWaiting} salesStart={SALES_START} period={period} />;
}
