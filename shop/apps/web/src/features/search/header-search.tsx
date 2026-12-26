import { HeaderSearchForm } from './header-search-form';
import { readSearchData } from './search-data';

export async function HeaderSearch() {
    return <HeaderSearchForm {...(await readSearchData())} />;
}
