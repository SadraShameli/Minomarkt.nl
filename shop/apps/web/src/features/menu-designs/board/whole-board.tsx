'use client';

import { useState } from 'react';

import { createDownloadJob } from '~/features/menu-designs/files/download-job';
import type { LoadedDesigns } from '~/features/menu-designs/menu/load-designs';

import { BoardProvider } from './board-context';
import { BoardPanel } from './board-panel';
import { DesignGroups } from './design-groups';
import { MenuReceipt } from './menu-receipt';
import { ScreenViewer } from './screen-viewer';

export function WholeBoard({ loaded }: { readonly loaded: LoadedDesigns }) {
    const [job] = useState(createDownloadJob);

    return (
        <BoardProvider job={job} loaded={loaded}>
            <aside className="z-12 min-[1001px]:pointer-events-none min-[1001px]:col-start-1 min-[1001px]:row-start-1 min-[1001px]:row-end-3 min-[1001px]:mt-28 min-[1001px]:mr-gutter min-[1001px]:mb-22 min-[1001px]:w-(--receipt-width) min-[1001px]:justify-self-end">
                <MenuReceipt />
            </aside>
            <BoardPanel>
                <DesignGroups />
            </BoardPanel>
            <ScreenViewer />
        </BoardProvider>
    );
}
