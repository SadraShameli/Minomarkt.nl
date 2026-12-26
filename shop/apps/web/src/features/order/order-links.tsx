import { Icon, IconName } from '~/components/icons';
import { linkTarget, type PageLink } from '~/components/page/arrow-link';
import { buttonVariants } from '~/components/ui/button';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';

import {
    type AskedOrder,
    payPageAddress,
    privateAddress,
} from './order-address';
import { OrderAction, type OrderButton } from './order-state';
import { trustedPayAddress } from './pay/pay-address';
import type { ShopPages } from './shop-pages';

export interface OrderPlaces {
    readonly googleUrl: string;
    readonly order: AskedOrder;
    readonly pages: ShopPages;
}

export function placeOf(
    { action, address }: OrderButton,
    { googleUrl, order, pages }: OrderPlaces,
): string | null {
    switch (action) {
        case OrderAction.Contact:
            return pages.contactUrl;
        case OrderAction.ContinuePaying:
            return address === null ? null : trustedPayAddress(address);
        case OrderAction.OtherWay:
        case OrderAction.Pay:
            return payPageAddress(order);
        case OrderAction.Refresh:
            return privateAddress(order);
        case OrderAction.Review:
            return googleUrl || null;
        case OrderAction.SignIn:
            return accountAddress(AccountSection.Overview);
        default:
            return null;
    }
}

export function contactLink({ contactUrl }: ShopPages): PageLink {
    return { title: 'Contact', url: contactUrl };
}

export function shoppingLink({ orderUrl }: ShopPages): PageLink {
    return { title: 'Verder winkelen', url: orderUrl };
}

export function ArrowLabel({ children }: { readonly children: string }) {
    return (
        <>
            <span className="link-line">{children}</span>
            <Icon name={IconName.Arrow} />
        </>
    );
}

export function OrderLink({ link }: { readonly link: PageLink }) {
    return (
        <a
            className={buttonVariants({ size: 'link', variant: 'link' })}
            {...linkTarget(link)}
        >
            <ArrowLabel>{link.title}</ArrowLabel>
        </a>
    );
}

export function OrderButtonLink({
    link,
    variant = 'default',
}: {
    readonly link: PageLink;
    readonly variant?: 'dark' | 'default' | 'outline';
}) {
    return (
        <a className={buttonVariants({ variant })} {...linkTarget(link)}>
            {link.title}
        </a>
    );
}
