'use client';

import type { ReactNode } from 'react';

import { useCatalogue } from './catalogue-here';
import { chosenGroup } from './category-rows';

interface CatalogueFaceProps {
    readonly ofGroups: readonly ReactNode[];
    readonly usual: ReactNode;
}

export function CatalogueFace({ ofGroups, usual }: CatalogueFaceProps) {
    const {
        base: { groups },
        view: { selection },
    } = useCatalogue();
    const group = chosenGroup(selection, groups);

    return group === null ? usual : (ofGroups[groups.indexOf(group)] ?? usual);
}
