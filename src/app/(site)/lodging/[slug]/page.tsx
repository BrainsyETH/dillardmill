import type { Metadata } from "next";
import { RentalPage } from "@/components/units/RentalPage";
import { getUnitBySlug } from "@/lib/stays/queries";
import { getUnitUrl } from "@/lib/utils/slugToUrl";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const unit = await getUnitBySlug(slug);
  if (!unit) return {};
  return {
    title: `${unit.name} · Request dates | Pine Valley at Dillard Mill`,
    // Search engines should show the illustrated page, not the request form.
    alternates: { canonical: getUnitUrl(slug) },
  };
}

export default async function Page({ params }: Props) {
  return <RentalPage slug={(await params).slug} />;
}
