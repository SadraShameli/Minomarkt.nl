import { isProblem } from '@minomarkt/shared/shapes/answers';
import { redirect } from 'next/navigation';

import { PAGE_LINKS, PageLink } from '~/content/page-link-list';
import { readPageLinks } from '~/server/content';
import { readSettings } from '~/server/shop';

import {
    type AskedOrder,
    payPageAddress,
    privateAddress,
} from './order-address';
import { OrderHidden, Unseen, unseenAfter } from './order-hidden';
import { readReturned } from './order-shown';
import { payScreen } from './pay-screen';

async function readPrivacyUrl(): Promise<string> {
    const { privacy } = await readPageLinks();
    return (
        privacy?.address ?? `/${PAGE_LINKS[PageLink.Privacy].usualAddress}/`
    );
}

export async function PayPage({
    order,
}: {
    readonly order: AskedOrder | null;
}) {
    if (order === null) {
        return <OrderHidden address="" reason={Unseen.Hidden} />;
    }
    const [view, settings, privacyUrl] = await Promise.all([
        readReturned(order),
        readSettings(),
        readPrivacyUrl(),
    ]);
    const address = payPageAddress(order);
    if (isProblem(view)) {
        return <OrderHidden address={address} reason={unseenAfter(view)} />;
    }
    if (isProblem(settings)) {
        return <OrderHidden address={address} reason={Unseen.OutOfReach} />;
    }
    return (
        payScreen({ order, privacyUrl, settings, view }) ??
        redirect(privateAddress(order))
    );
}
