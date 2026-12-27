'use client';

import { showMissingPart } from '~/components/messages';
import { onDemand, useLatePart } from '~/lib/on-demand';

import { useCatalogueWish } from './catalogue-wish';
import type { FilterSheetProps } from './filter-sheet';

const sheet = onDemand(
    async () => (await import('./filter-sheet')).FilterSheet,
);

export function FilterPlace(props: Omit<FilterSheetProps, 'isOpen'>) {
    const { isFilterOpen, setFilterOpen } = useCatalogueWish();
    const FilterSheet = useLatePart(sheet, isFilterOpen, () => {
        setFilterOpen(false);
        showMissingPart();
    });

    return FilterSheet && <FilterSheet {...props} isOpen={isFilterOpen} />;
}
