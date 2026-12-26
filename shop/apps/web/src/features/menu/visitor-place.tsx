import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { ReactNode } from 'react';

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
        >
            {children}
        </VisitorProvider>
    );
}
