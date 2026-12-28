'use client';

import { showMissingPart } from '~/components/messages';
import { onDemand, useLatePart } from '~/lib/on-demand';

import { useCatalogueWish } from './catalogue-wish';
import type { FilterSheetProps } from './filter-sheet';

const sheet = onDemand(() => import('./filter-sheet'));

export function FilterPlace(props: Omit<FilterSheetProps, 'isOpen'>) {
    const { isFilterOpen, setFilterOpen } = useCatalogueWish();
    const loaded = useLatePart(sheet, isFilterOpen, () => {
        setFilterOpen(false);
        showMissingPart();
    });

    return loaded && <loaded.FilterSheet {...props} isOpen={isFilterOpen} />;
}
