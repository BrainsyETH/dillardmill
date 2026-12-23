import { NextResponse } from 'next/server';
import { getMapMarkers } from '@/lib/db/map-markers';
import { publishedUnits } from '@/lib/content/property';
import { getAllUnits } from '@/lib/stays/queries';
import { getUnitUrl } from '@/lib/utils/slugToUrl';

// Public, read-only marker list for the property maps and embeds.
// Editing goes through /api/admin/map-markers (owner session required).
export const revalidate = 300;

export async function GET() {
  try {
    const [markers, listed] = await Promise.all([getMapMarkers(), getAllUnits()]);
    // A stay hidden in /admin keeps its place on the map, without a booking link.
    const hidden = publishedUnits
      .filter((p) => !listed.some((u) => u.slug.current === p.slug.current))
      .map((p) => getUnitUrl(p.slug.current));
    return NextResponse.json({
      markers: markers.map((m) =>
        m.detailUrl && hidden.includes(m.detailUrl) ? { ...m, bookingUrl: undefined } : m),
    });
  } catch (error) {
    console.error('GET /api/map-markers error:', error);
    return NextResponse.json({ error: 'Failed to load map markers' }, { status: 500 });
  }
}
