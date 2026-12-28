import type { SeenPackage } from '~/features/menu';
import { currentQueryClient } from '~/lib/query/query-client';

import { partsOf, seenPackage, startPackage } from './package-state';
import { packageWindow } from './window-queries';

export async function seePackage(address: string): Promise<SeenPackage> {
    const { dishes, offered } = await currentQueryClient().fetchQuery(
        packageWindow(address),
    );
    const parts = partsOf(offered, dishes);
    return seenPackage(
        offered,
        parts,
        { ...startPackage(parts, []), steps: [] },
        false,
    );
}
