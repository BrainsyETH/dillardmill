import { getSettings, listTaxes } from "./repository";

export interface Policies {
  cancellationPolicy: string | null;
  houseRules: string | null;
  checkInTime: string | null;
  checkOutTime: string | null;
  taxed: boolean;
}

/** The policies and times set in /admin → Settings, or null when there is no database to ask. */
export async function getPolicies(): Promise<Policies | null> {
  if (!process.env.DATABASE_URL) return null;
  try {
    const [settings, taxes] = await Promise.all([getSettings(), listTaxes()]);
    return { ...settings, taxed: taxes.length > 0 };
  } catch (error) {
    console.error("Policies unavailable", error instanceof Error ? error.message : error);
    return null;
  }
}
