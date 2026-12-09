import { Queue, type QueueFilters } from '@/components/queue';
export default function Applications({ searchParams }: { searchParams: QueueFilters }) { return <Queue searchParams={searchParams} mode="applications"/>; }
