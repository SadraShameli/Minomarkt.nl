'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';

import { currentQueryClient } from './query-client';

export function QueryProvider({ children }: { readonly children: ReactNode }) {
    const [client] = useState(currentQueryClient);

    return (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
}
