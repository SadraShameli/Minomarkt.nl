'use client';

import { onDemand, usePart } from '~/lib/on-demand';

import type { HeaderSearchFormProps } from './search-forms';

const searchForm = onDemand(() => import('./search-forms'));

export const loadHeaderSearch = searchForm.load;

export function HeaderSearchForm(data: HeaderSearchFormProps) {
    const loaded = usePart(searchForm);

    return loaded && <loaded.HeaderSearchForm {...data} />;
}
