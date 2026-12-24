import type { Metadata } from 'next';
import { AppRoot } from '@/components/app-root';
export const metadata: Metadata = { robots: { index: false } };
export default function Page() { return <AppRoot />; }
