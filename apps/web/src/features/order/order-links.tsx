import { linkTarget, type PageLink } from '~/components/page/arrow-link';
import { ButtonLink } from '~/components/page/button-link';

import type { OrderWords } from './order-state';
import { type OrderSign, SignOf } from './order-tile';
import type { ShopPages } from './shop-pages';

export function contactLink(
    { contactUrl }: ShopPages,
    t: OrderWords['t'],
): PageLink {
    return { title: t('actions.contact'), url: contactUrl };
}

export function shoppingLink(
    { orderUrl }: Pick<ShopPages, 'orderUrl'>,
    t: OrderWords['t'],
): PageLink {
    return { title: t('actions.keepShopping'), url: orderUrl };
}

export function OrderButtonLink({
    link,
    sign,
    variant = 'default',
}: {
    readonly link: PageLink;
    readonly sign: OrderSign;
    readonly variant?: 'dark' | 'default' | 'outline';
}) {
    return (
        <ButtonLink as="a" variant={variant} {...linkTarget(link)}>
            <SignOf sign={sign} />
            {link.title}
        </ButtonLink>
    );
}
