'use client';

import {
    type ComponentType,
    useEffect,
    useEffectEvent,
    useState,
} from 'react';

import { showMissingPart } from '~/components/messages';

import { useCatalogueWish } from './catalogue-wish';
import type { FilterSheetProps } from './filter-sheet';

export function FilterPlace(props: FilterSheetProps) {
    const { isFilterOpen, setFilterOpen } = useCatalogueWish();
    const [Sheet, setSheet] =
        useState<ComponentType<FilterSheetProps> | null>(null);

    const load = useEffectEvent(async (): Promise<void> => {
        try {
            const { FilterSheet } = await import('./filter-sheet');
            setSheet(() => FilterSheet);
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

    return Sheet && <Sheet {...props} />;
}
