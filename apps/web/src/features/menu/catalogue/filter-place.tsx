'use client';

import { type ComponentType, useEffect, useEffectEvent, useState } from 'react';
import { flushSync } from 'react-dom';

import { showMissingPart } from '~/components/messages';

import { useCatalogueWish } from './catalogue-wish';
import type { FilterSheetProps } from './filter-sheet';

export function FilterPlace(props: Omit<FilterSheetProps, 'isOpen'>) {
    const { isFilterOpen, setFilterOpen } = useCatalogueWish();
    const [Sheet, setSheet] = useState<ComponentType<FilterSheetProps> | null>(
        null,
    );
    const [isMounted, setIsMounted] = useState(false);

    const load = useEffectEvent(async (): Promise<void> => {
        try {
            const { FilterSheet } = await import('./filter-sheet');
            flushSync(() => setSheet(() => FilterSheet));
            setIsMounted(true);
        } catch {
            setFilterOpen(false);
            showMissingPart();
        }
    });

    useEffect(() => {
        if (isFilterOpen && Sheet === null) {
            void load();
        }
    }, [isFilterOpen, Sheet]);

    return Sheet && <Sheet {...props} isOpen={isFilterOpen && isMounted} />;
}
