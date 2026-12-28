import { useQueryStates } from 'nuqs';
import { useEffectEvent, useLayoutEffect } from 'react';

import { MENU_FILTER_KEYS, MENU_FILTER_PARSERS } from './menu-filter-state';

type InAddress = ReturnType<typeof useQueryStates<typeof MENU_FILTER_PARSERS>>;

export interface AddressFilter {
    readonly asked: InAddress[0];
    readonly setAsked: InAddress[1];
}

export function FilterInAddress({
    onRead,
}: {
    readonly onRead: (read: AddressFilter) => void;
}) {
    const [asked, setAsked] = useQueryStates(MENU_FILTER_PARSERS, {
        scroll: false,
        urlKeys: MENU_FILTER_KEYS,
    });

    const tell = useEffectEvent(onRead);

    useLayoutEffect(() => {
        tell({ asked, setAsked });
    }, [asked, setAsked]);

    return null;
}
