import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { ReactNode } from 'react';

import { readOrderingForVisitor } from '~/features/pickup-status';
import { readSettings } from '~/server/shop';

import { VisitorProvider } from './visitor';

export async function VisitorPlace({
    children,
}: {
    readonly children: ReactNode;
}) {
    const settings = await readSettings();

    return (
        <VisitorProvider
            isOrderingOn={!isProblem(settings) && settings.ordering.enabled}
            readOrdering={readOrderingForVisitor}
        >
            {children}
        </VisitorProvider>
    );
}
