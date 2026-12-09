import { Queue, type QueueFilters } from '@/components/queue';
export default function History({ searchParams }: { searchParams: QueueFilters }) { return <Queue searchParams={searchParams} mode="history"/>; }
