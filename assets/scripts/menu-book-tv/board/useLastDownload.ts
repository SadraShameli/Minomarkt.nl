import { useCallback, useState } from 'react';

import { readStored, writeStored } from './useBoardState';

const LAST_DOWNLOAD_KEY = 'mino-tv-last-download';

export function useLastDownload(): [
    readonly string[],
    (ids: readonly string[]) => void,
] {
    const [ids, setIds] = useState<readonly string[]>(() =>
        (readStored(LAST_DOWNLOAD_KEY) ?? '').split(',').filter(Boolean),
    );
    const remember = useCallback((next: readonly string[]) => {
        writeStored(LAST_DOWNLOAD_KEY, next.join(','));
        setIds(next);
    }, []);

    return [ids, remember];
}
