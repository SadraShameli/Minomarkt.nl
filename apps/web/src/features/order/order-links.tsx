import { ArrowRight } from 'lucide-react';

import { linkTarget, type PageLink } from '~/components/page/arrow-link';
import { ButtonLink } from '~/components/page/button-link';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';

import {
    type AskedOrder,
    payPageAddress,
    privateAddress,
} from './order-address';
import { OrderAction, type OrderButton, type OrderWords } from './order-state';
import { trustedPayAddress } from './pay/pay-address';
import type { ShopPages } from './shop-pages';

export const ARROW_TURNS = 'rtl:[--arrow-shift:-0.25em]';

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
        case OrderAction.Contact: {
            return pages.contactUrl;
        }
        case OrderAction.ContinuePaying: {
            return address === null ? null : trustedPayAddress(address);
        }
        case OrderAction.OtherWay:
        case OrderAction.Pay: {
            return payPageAddress(order);
        }
        case OrderAction.Refresh: {
            return privateAddress(order);
        }
        case OrderAction.Review: {
            return googleUrl || null;
        }
        case OrderAction.SignIn: {
            return accountAddress(AccountSection.Overview);
        }
        default: {
            return null;
        }
    }
}

export function contactLink(
    { contactUrl }: ShopPages,
    t: OrderWords['t'],
): PageLink {
    return { title: t('actions.contact'), url: contactUrl };
}

export function shoppingLink(
    { orderUrl }: ShopPages,
    t: OrderWords['t'],
): PageLink {
    return { title: t('actions.keepShopping'), url: orderUrl };
}

export function ArrowLabel({ children }: { readonly children: string }) {
    return (
        <>
            <span className="link-line">{children}</span>
            <ArrowRight className="rtl:-scale-x-100" />
        </>
    );
}

export function OrderLink({ link }: { readonly link: PageLink }) {
    return (
        <ButtonLink
            as="a"
            className={ARROW_TURNS}
            size="link"
            variant="link"
            {...linkTarget(link)}
        >
            <ArrowLabel>{link.title}</ArrowLabel>
        </ButtonLink>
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
        <ButtonLink as="a" variant={variant} {...linkTarget(link)}>
            {link.title}
        </ButtonLink>
    );
}
