import type { ComponentProps } from 'react';

import { Panel } from '~/components/page/panels';

export function BoardPanel(
    props: Omit<ComponentProps<typeof Panel>, 'className'>,
) {
    return (
        <Panel
            className="min-[1001px]:col-start-1 min-[1001px]:row-start-2 min-[1001px]:min-h-[calc(100dvh-280px)] min-[1001px]:pt-[calc(var(--radius-panel)+var(--spacing-space-52-64))] min-[1001px]:pr-[calc(var(--spacing-gutter)+var(--receipt-room))]"
            {...props}
        />
    );
}
