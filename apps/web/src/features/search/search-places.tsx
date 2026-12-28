import { PartMessages } from '~/components/part-messages';

import { readSearchData } from './search-data';
import { HeaderSearchForm } from './search-forms';

export async function HeaderSearch() {
    const { favourites, list, prices } = await readSearchData();
    return (
        <PartMessages parts={['search']}>
            <HeaderSearchForm
                favourites={favourites}
                list={list}
                prices={prices}
            />
        </PartMessages>
    );
}
