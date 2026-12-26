import { HeaderSearchForm } from './header-search-form';
import { readSearchData } from './search-data';

export async function HeaderSearch() {
    const { favourites, list, prices } = await readSearchData();
    return (
        <HeaderSearchForm
            favourites={favourites}
            list={list}
            prices={prices}
        />
    );
}
