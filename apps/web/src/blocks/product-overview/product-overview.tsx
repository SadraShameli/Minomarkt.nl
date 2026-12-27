import type { OuterBlockProps } from '~/views/types';

import { OrderPage } from './order-page';

export function ProductOverview({
    Blocks,
    page,
    searchParams,
}: OuterBlockProps) {
    return (
        <OrderPage
            Blocks={Blocks}
            page={page}
            path={page.address}
            place={null}
            placeTexts={null}
            searchParams={searchParams}
        />
    );
}
