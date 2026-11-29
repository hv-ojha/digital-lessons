import { MetadataRoute } from 'next';
import { getPublishedLessons } from '@/lib/db/lessons-server';
import { siteUrl } from '@/lib/site-url';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lessons = await getPublishedLessons();
  return [
    { url: siteUrl, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    ...lessons.map(({ id, updated_at }) => ({ url: `${siteUrl}/lessons/${id}`, lastModified: updated_at, changeFrequency: 'weekly' as const, priority: 0.8 })),
  ];
}
