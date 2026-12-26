import { readSearchData } from './search-data';
import { SiteSearchForm } from './site-search-form';

export async function SiteSearchField({
    className,
}: {
    readonly className?: string;
}) {
    const { list, prices } = await readSearchData();
    return (
        <SiteSearchForm className={className} list={list} prices={prices} />
    );
}
