import { useEffect, useState } from 'react';

import { isPageLeaving, LONGEST_LEAVING_MS } from './page-leaving';
import { useFreshPage } from './use-fresh-page';

export function useLeaving(): boolean {
    const [isStillLeaving, setIsStillLeaving] = useState(isPageLeaving);
    useFreshPage();

    useEffect(() => {
        if (!isStillLeaving) {
            return undefined;
        }
        const wait = window.setTimeout(
            setIsStillLeaving,
            LONGEST_LEAVING_MS,
            false,
        );
        return () => {
            window.clearTimeout(wait);
        };
    }, [isStillLeaving]);

    return isStillLeaving;
}
