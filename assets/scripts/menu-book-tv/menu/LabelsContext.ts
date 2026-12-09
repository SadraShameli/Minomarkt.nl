import { createContext, useContext } from 'react';

import { MissingLabelsError } from '~/scripts/menu-book-tv/errors';

import type { Labels } from './Labels';

export const LabelsContext = createContext<Labels | null>(null);

export function useLabels(): Labels {
    const labels = useContext(LabelsContext);
    if (labels === null) {
        throw new MissingLabelsError();
    }
    return labels;
}
