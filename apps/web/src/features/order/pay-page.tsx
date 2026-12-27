import { isProblem } from '@minomarkt/shared/shapes/answers';
import { getLocale } from 'next-intl/server';

import { redirect } from '~/lib/i18n/navigation';
import { readSettings } from '~/server/shop';

import {
    type AskedOrder,
    payPageAddress,
    privateAddress,
} from './order-address';
import { OrderHidden, Unseen, unseenAfter } from './order-hidden';
import { readReturned } from './order-shown';
import { payScreen } from './pay-screen';
import { readShopPages } from './shop-pages';

export async function PayPage({
    order,
}: {
    readonly order: AskedOrder | null;
}) {
    const pages = await readShopPages();
    if (order === null) {
        return <OrderHidden address="" pages={pages} reason={Unseen.Hidden} />;
    }
    const [view, settings] = await Promise.all([
        readReturned(order),
        readSettings(),
    ]);
    const address = payPageAddress(order);
    if (isProblem(view)) {
        return (
            <OrderHidden
                address={address}
                pages={pages}
                reason={unseenAfter(view)}
            />
        );
    }
    if (isProblem(settings)) {
        return (
            <OrderHidden
                address={address}
                pages={pages}
                reason={Unseen.OutOfReach}
            />
        );
    }
    return (
        payScreen({ order, pages, settings, view }) ??
        redirect({ href: privateAddress(order), locale: await getLocale() })
    );
}
