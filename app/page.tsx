import { HomeClientWrapper } from '@/components/home-client-wrapper';
import { getLessons } from '@/lib/db/lessons-server';

export const dynamic = 'force-dynamic';

export default async function Home() {
  return <HomeClientWrapper firstPage={await getLessons()} />;
}
