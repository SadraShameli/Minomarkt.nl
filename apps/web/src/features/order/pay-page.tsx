import { isProblem } from '@minomarkt/shared/shapes/answers';

import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SessionPlace } from '~/features/account/server/session-place';
import { redirect } from '~/lib/i18n/navigation';
import { readSettings } from '~/server/shop';

import {
    type AskedOrder,
    payPageAddress,
    privateAddress,
} from './order-address';
import { OrderHidden, Unseen, unseenAfter } from './order-hidden';
import { readReturned } from './order-shown';
import { readOrderWords } from './order-words';
import { payScreen } from './pay-screen';
import { readShopPages } from './shop-pages';

export async function PayPage({
    order,
}: {
    readonly order: AskedOrder | null;
}) {
    if (order === null) {
        return (
            <OrderHidden
                address=""
                pages={await readShopPages()}
                reason={Unseen.Hidden}
            />
        );
    }
    const [pages, view, settings, words] = await Promise.all([
        readShopPages(),
        readReturned(order),
        readSettings(),
        readOrderWords(),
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
    const screen = payScreen({ order, pages, settings, view, words });
    return screen === null ? (
        redirect({ href: privateAddress(order), locale: words.locale })
    ) : (
        <>
            {order.key === null && (
                <SessionPlace
                    signInAddress={accountAddress(AccountSection.Orders)}
                />
            )}
            {screen}
        </>
    );
}
