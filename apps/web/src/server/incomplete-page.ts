import 'server-only';

import { io, unstable_cache } from 'next/cache';

const TRIED_AGAIN_AFTER_SECONDS = 10;

const makeShortLived = unstable_cache(
    () => Promise.resolve(true),
    ['incomplete page'],
    { revalidate: TRIED_AGAIN_AFTER_SECONDS },
);

export async function leavePageOutOfMemory(): Promise<void> {
    await makeShortLived();
    await io();
}
