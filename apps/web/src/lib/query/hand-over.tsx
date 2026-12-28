import 'server-only';

import type { QueryKey } from '@tanstack/react-query';
import { connection } from 'next/server';
import type { ReactNode } from 'react';

import { HandedOver } from './handed-over';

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

    return (
        <HandedOver answers={answers} visit={crypto.randomUUID()}>
            {children}
        </HandedOver>
    );
}
