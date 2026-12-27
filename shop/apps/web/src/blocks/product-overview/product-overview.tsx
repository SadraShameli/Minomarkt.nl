import type { BlockProps } from '~/views/types';

import { OrderPage } from './order-page';

export function ProductOverview({ Blocks, page, searchParams }: BlockProps) {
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
