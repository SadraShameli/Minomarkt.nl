import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';

import { createQueryClient } from '~/lib/query/query-client';

export function WithQuery({
    children,
    client: given,
}: {
    readonly children: ReactNode;
    readonly client?: QueryClient;
}) {
    const [own] = useState(createQueryClient);

    return (
        <QueryClientProvider client={given ?? own}>
            {children}
        </QueryClientProvider>
    );
}
