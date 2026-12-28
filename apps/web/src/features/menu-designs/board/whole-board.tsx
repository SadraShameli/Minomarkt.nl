'use client';

import '~/features/menu-designs/screens.css';

import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { useState } from 'react';

import { createDownloadJob } from '~/features/menu-designs/files/download-job';
import type { LoadedDesigns } from '~/features/menu-designs/menu/load-designs';

import { BoardProvider } from './board-context';
import { BoardPanel } from './board-panel';
import { useBoardWords } from './board-words';
import { DesignGroups } from './design-groups';
import { MenuReceipt } from './menu-receipt';

export interface WholeBoardProps {
    readonly isStaff: boolean;
    readonly loaded: LoadedDesigns;
}

export function WholeBoard({ isStaff, loaded }: WholeBoardProps) {
    const words = useBoardWords();
    const [job] = useState(() => createDownloadJob(words));

    return (
        <NuqsAdapter>
            <BoardProvider isStaff={isStaff} job={job} loaded={loaded}>
                <aside className="z-12 min-[1001px]:pointer-events-none min-[1001px]:col-start-1 min-[1001px]:row-start-1 min-[1001px]:row-end-3 min-[1001px]:me-gutter min-[1001px]:mt-28 min-[1001px]:mb-22 min-[1001px]:w-(--receipt-width) min-[1001px]:justify-self-end">
                    <MenuReceipt />
                </aside>
                <BoardPanel>
                    <DesignGroups />
                </BoardPanel>
            </BoardProvider>
        </NuqsAdapter>
    );
}
