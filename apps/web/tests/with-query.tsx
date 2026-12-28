import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { createQueryClient } from '~/lib/query/query-client';

export function WithQuery({ children }: { readonly children: ReactNode }) {
    return (
        <QueryClientProvider client={createQueryClient()}>
            {children}
        </QueryClientProvider>
    );
}
