import { readSearchData } from './search-data';
import { HeaderSearchForm, SiteSearchForm } from './search-forms';

export async function HeaderSearch() {
    const { favourites, list, prices } = await readSearchData();
    return (
        <HeaderSearchForm favourites={favourites} list={list} prices={prices} />
    );
}

export async function SiteSearchField({
    className,
}: {
    readonly className?: string;
}) {
    const { list, prices } = await readSearchData();
    return <SiteSearchForm className={className} list={list} prices={prices} />;
}
