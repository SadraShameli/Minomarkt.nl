import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { createQueryClient } from '~/lib/query/query-client';

export function WithQuery({
    children,
    client = createQueryClient(),
}: {
    readonly children: ReactNode;
    readonly client?: QueryClient;
}) {
    return (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
}
