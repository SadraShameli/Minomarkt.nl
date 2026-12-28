'use client';

import { useSearchParams } from 'next/navigation';
import { useEffectEvent, useLayoutEffect } from 'react';

import { useInBrowser } from '~/lib/use-in-browser';

interface AddressHereProps {
    readonly onRead: (search: string) => void;
}

function Reader({ onRead }: AddressHereProps) {
    const search = useSearchParams().toString();
    const tell = useEffectEvent(onRead);

    useLayoutEffect(() => {
        tell(search);
    }, [search]);

    return null;
}

export function AddressHere(props: AddressHereProps) {
    return useInBrowser() && <Reader {...props} />;
}
