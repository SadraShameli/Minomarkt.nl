import { notifyManager, QueryClient } from '@tanstack/react-query';

const FRESH_FOR_MS = 5 * 60_000;
const MOST_RETRIES = 1;

function hadNoAnswer(error: unknown): boolean {
    return error instanceof TypeError;
}

export function createQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            mutations: { retry: false },
            queries: {
                refetchOnWindowFocus: true,
                retry: (failures, error) =>
                    typeof window !== 'undefined' &&
                    failures < MOST_RETRIES &&
                    hadNoAnswer(error),
                staleTime: FRESH_FOR_MS,
            },
        },
    });
}

let ofBrowser: QueryClient | undefined;

export function currentQueryClient(): QueryClient {
    if (typeof window === 'undefined') {
        return createQueryClient();
    }
    if (ofBrowser === undefined) {
        notifyManager.setScheduler(queueMicrotask);
        ofBrowser = createQueryClient();
    }
    return ofBrowser;
}
