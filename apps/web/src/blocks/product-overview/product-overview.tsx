import type { BlockProps } from '~/views/types';

import { OrderPage } from './order-page';

export function ProductOverview({ page, searchParams }: BlockProps) {
    return (
        <OrderPage
            page={page}
            path={page.address}
            place={null}
            placeTexts={null}
            searchParams={searchParams}
        />
    );
}
