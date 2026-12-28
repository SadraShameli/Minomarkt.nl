import {
    ArrowRight,
    CreditCard,
    type LucideIcon,
    MessageCircle,
    Pencil,
    ReceiptText,
    RefreshCw,
    RotateCcw,
    ShoppingBag,
    Star,
    User,
    Wallet,
    X,
} from 'lucide-react';
import type { ReactNode } from 'react';

import { linkTarget, type PageLink } from '~/components/page/arrow-link';
import { ButtonLink } from '~/components/page/button-link';
import { cn } from '~/lib/utils';

import { OrderAction } from './order-kinds';

export const OrderOnward = {
    KeepShopping: 'keep_shopping',
    MyOrders: 'my_orders',
} as const;

export type OrderOnward = (typeof OrderOnward)[keyof typeof OrderOnward];

export type OrderSign = OrderAction | OrderOnward;

export const TileGround = {
    Card: 'card',
    Panel: 'panel',
} as const;

export type TileGround = (typeof TileGround)[keyof typeof TileGround];

const SIGNS: Readonly<Record<OrderSign, LucideIcon>> = {
    [OrderAction.Again]: RotateCcw,
    [OrderAction.Cancel]: X,
    [OrderAction.Change]: Pencil,
    [OrderAction.Contact]: MessageCircle,
    [OrderAction.ContinuePaying]: CreditCard,
    [OrderAction.OtherWay]: Wallet,
    [OrderAction.Pay]: CreditCard,
    [OrderAction.Refresh]: RefreshCw,
    [OrderAction.Review]: Star,
    [OrderAction.SignIn]: User,
    [OrderOnward.KeepShopping]: ShoppingBag,
    [OrderOnward.MyOrders]: ReceiptText,
};

const TILE =
    'min-h-size-52-60 w-full justify-start gap-space-12-14 px-space-9-10 pe-space-20-24 text-start text-16-18 leading-[1.2] whitespace-normal @min-[620px]:w-auto @min-[620px]:gap-2.5';

const CHIPS: Readonly<Record<TileGround, string>> = {
    [TileGround.Card]: 'bg-white',
    [TileGround.Panel]: 'bg-primary-100 group-hover/button:bg-white',
};

export function tileLook(ground: TileGround) {
    return {
        className: TILE,
        size: 'none',
        variant: ground === TileGround.Card ? 'soft' : 'outline',
    } as const;
}

export function SignOf({ sign }: { readonly sign: OrderSign }) {
    const Sign = SIGNS[sign];

    return <Sign aria-hidden className="size-5" />;
}

export function TileLabel({
    children,
    ground,
    sign,
}: {
    readonly children: string;
    readonly ground: TileGround;
    readonly sign: OrderSign;
}) {
    return (
        <>
            <span
                className={cn(
                    'grid size-9 flex-none place-items-center rounded-pill transition-[background-color] desktop:size-10',
                    CHIPS[ground],
                )}
            >
                <SignOf sign={sign} />
            </span>
            {children}
            <ArrowRight
                aria-hidden
                className="ms-auto size-4.5 transition-[translate] duration-450 ease-soft motion-safe:group-hover/button:translate-x-[calc(0.25em*var(--forward))] rtl:-scale-x-100"
            />
        </>
    );
}

export function OrderTile({
    ground = TileGround.Card,
    link,
    sign,
}: {
    readonly ground?: TileGround;
    readonly link: PageLink;
    readonly sign: OrderSign;
}) {
    return (
        <ButtonLink as="a" {...tileLook(ground)} {...linkTarget(link)}>
            <TileLabel ground={ground} sign={sign}>
                {link.title}
            </TileLabel>
        </ButtonLink>
    );
}

export function OrderTiles({ children }: { readonly children: ReactNode }) {
    return (
        <div className="@container w-full">
            <div className="grid gap-2 @min-[620px]:flex @min-[620px]:flex-wrap @min-[620px]:gap-2.5">
                {children}
            </div>
        </div>
    );
}
