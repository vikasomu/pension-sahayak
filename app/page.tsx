import { Queue, type QueueFilters } from '@/components/queue';
export default function Home({ searchParams }: { searchParams: QueueFilters }) { return <Queue searchParams={searchParams} mode="home"/>; }
