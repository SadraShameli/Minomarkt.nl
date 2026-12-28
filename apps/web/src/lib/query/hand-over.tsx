import 'server-only';

import {
    dehydrate,
    HydrationBoundary,
    type QueryKey,
} from '@tanstack/react-query';
import { connection } from 'next/server';
import type { ReactNode } from 'react';

import { createQueryClient } from './query-client';

export interface HandedAnswer {
    readonly answer: object;
    readonly queryKey: QueryKey;
}

export async function HandOver({
    answers,
    children,
}: {
    readonly answers: readonly HandedAnswer[];
    readonly children: ReactNode;
}) {
    await connection();
    const client = createQueryClient();
    for (const { answer, queryKey } of answers) {
        client.setQueryData(queryKey, answer);
    }

    return (
        <HydrationBoundary state={dehydrate(client)}>
            {children}
        </HydrationBoundary>
    );
}
