import { readSearchData } from './search-data';
import { HeaderSearchForm } from './search-forms';

export async function HeaderSearch() {
    const { favourites, list, prices } = await readSearchData();
    return (
        <HeaderSearchForm favourites={favourites} list={list} prices={prices} />
    );
}
