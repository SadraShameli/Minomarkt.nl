import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { QueryKey } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { HandOver } from '~/lib/query/hand-over';

export function HandOverList({
    answer,
    children,
    queryKey,
}: {
    readonly answer: object;
    readonly children: ReactNode;
    readonly queryKey: QueryKey;
}) {
    return (
        <HandOver answers={isProblem(answer) ? [] : [{ answer, queryKey }]}>
            {children}
        </HandOver>
    );
}
