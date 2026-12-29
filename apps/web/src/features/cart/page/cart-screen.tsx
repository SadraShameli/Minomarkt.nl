'use client';

import { amountText } from '@minomarkt/shared/amounts';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { DepositMode } from '@minomarkt/shared/values/order';
import { Check, ExclamationMark } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { ArrivedMessages } from '~/components/messages/arrived-messages';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink, type PageLink } from '~/components/page/arrow-link';
import { PageTitle } from '~/components/page/page-title';
import { Panel, PanelTone } from '~/components/page/panels';
import { PlainLink } from '~/components/page/plain-link';
import { Trail, type TrailLink } from '~/components/page/trail';
import { GlidingNumber, Waiting, WaitingLook } from '~/components/page/waiting';
import { useShopWords } from '~/components/problem-text/shop-words';
import { Alert, AlertContent, AlertTitle } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import type { CartAnswer } from '~/features/cart/cart-answer';
import { isNewCart } from '~/features/cart/cart-plan';
import { useCart } from '~/features/cart/cart-provider';
import { closedText } from '~/features/cart/cart-texts';
import type { CartEvent } from '~/features/cart/cart-wishes';
import { measureCartPage } from '~/features/cart/measure-cart';
import type { ShownDish } from '~/features/menu';
import { routes } from '~/lib/routes';
import { useSaidWaiting } from '~/lib/said-waiting';
import { unbroken } from '~/lib/unbroken';
import { useInBrowser } from '~/lib/use-in-browser';
import { cn } from '~/lib/utils';

import { CartBar } from './cart-bar';
import { CartExtras, CartFavourites } from './cart-extras';
import { CartNotices } from './cart-notices';
import { EmptyCart } from './empty-cart';
import { CART_TITLE_ID, useLineFocus } from './line-focus';
import { LineList } from './line-list';
import { Overview, type OverviewProps } from './overview';

const LINES_WAITING = [0, 1, 2] as const;

const COLUMNS =
    'grid grid-cols-[minmax(0,1fr)] gap-space-20-24 min-[1001px]:grid-cols-[minmax(0,1fr)_minmax(0,440px)] min-[1001px]:items-start';

const [
    TRAIL_BEAT,
    TITLE_BEAT,
    COUNT_BEAT,
    TEXT_BEAT,
    LINES_BEAT,
    OVERVIEW_BEAT = 0,
] = beatsOf([
    EntranceEffect.Rise,
    EntranceEffect.Title,
    EntranceEffect.Rise,
    EntranceEffect.Rise,
    EntranceEffect.Card,
    EntranceEffect.Card,
]);

const ScreenState = {
    Empty: 'empty',
    Failed: 'failed',
    Filled: 'filled',
    Reading: 'reading',
} as const;

type ScreenState = (typeof ScreenState)[keyof typeof ScreenState];

export interface CartScreenProps extends Omit<OverviewProps, 'cart'> {
    readonly customerId: Id | null;
    readonly depositMode: DepositMode;
    readonly favourites: readonly ShownDish[];
    readonly introduction: string;
    readonly loaded: CartAnswer;
    readonly orderUrl: string;
    readonly showsExtras: boolean;
    readonly title: string;
    readonly toldCoupons: readonly string[];
    readonly trail: readonly TrailLink[];
}

interface ShownCart {
    readonly cart: CartView | null;
    readonly isReading: boolean;
    readonly state: ScreenState;
}

function useShownCart(loaded: CartAnswer, customerId: Id | null): ShownCart {
    const {
        cartClient,
        count,
        hasFailed,
        isChanging,
        isKnown,
        isReading,
        shown,
    } = useCart();
    const [start] = useState(loaded);
    const isInBrowser = useInBrowser();
    const first = loaded.kept?.cart ?? null;
    const cart = shown ?? (isInBrowser && isKnown ? null : first);

    useLayoutEffect(
        () => cartClient.standOnPageOf(customerId),
        [cartClient, customerId],
    );

    useLayoutEffect(() => {
        cartClient.open(start);
    }, [cartClient, start]);

    if (cart !== null && cart.count > 0) {
        return { cart, isReading, state: ScreenState.Filled };
    }
    const isUnread = !isKnown && loaded.kept === undefined;
    if (hasFailed && !isChanging && (isUnread || count > 0)) {
        return { cart: null, isReading, state: ScreenState.Failed };
    }
    return {
        cart: null,
        isReading,
        state: isUnread ? ScreenState.Reading : ScreenState.Empty,
    };
}

function useMeasuredPage(cart: CartView | null, isReading: boolean): void {
    const isMeasured = useRef(false);

    useEffect(() => {
        if (cart !== null && !isReading && !isMeasured.current) {
            isMeasured.current = true;
            measureCartPage(cart);
        }
    }, [cart, isReading]);
}

function ChangeStatus() {
    const t = useTranslations('cart');
    const locale = useLocale();
    const { cartClient } = useCart();
    const [text, setText] = useState('');

    const announce = useEffectEvent(({ after, problem }: CartEvent): void => {
        if (problem !== null) {
            return;
        }
        const updated = t('updated', {
            count: after?.count ?? 0,
            total: amountText(after?.amounts.total.netCents ?? 0, { locale }),
        });
        setText('');
        window.requestAnimationFrame(() => {
            setText(updated);
        });
    });

    useEffect(
        () => cartClient.listen((event) => announce(event)),
        [cartClient],
    );

    return (
        <p className="sr-only" role="status">
            {text}
        </p>
    );
}

function Heading({
    count,
    introduction,
    title,
}: {
    readonly count: number | null;
    readonly introduction: string;
    readonly title: string;
}) {
    const t = useTranslations('cart');

    return (
        <header className="mb-5 grid gap-x-space-26-32 gap-y-2 desktop:mb-9 desktop:grid-cols-[minmax(0,1fr)_auto] desktop:items-end">
            <PageTitle
                beat={TITLE_BEAT}
                className="outline-none"
                id={CART_TITLE_ID}
                tabIndex={-1}
                title={title}
            />
            {count !== null && (
                <Enter
                    beat={COUNT_BEAT}
                    className="font-bold whitespace-nowrap tabular-nums desktop:text-[20px]"
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {t.rich('count', {
                        count,
                        number: () => (
                            <GlidingNumber>{String(count)}</GlidingNumber>
                        ),
                    })}
                </Enter>
            )}
            {introduction !== '' && (
                <Enter
                    beat={TEXT_BEAT}
                    className="max-w-[40em] desktop:col-span-full"
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {unbroken(introduction)}
                </Enter>
            )}
        </header>
    );
}

function WaitingCart() {
    useSaidWaiting();

    return (
        <div aria-busy className={cn(COLUMNS, 'noscript:hidden')}>
            <div className="grid gap-space-11-12">
                {LINES_WAITING.map((line) => (
                    <Skeleton
                        className="h-size-104-120 rounded-[24px] desktop:h-size-146-170 desktop:rounded-[32px]"
                        key={line}
                    />
                ))}
            </div>
            <Skeleton className="h-size-276-320 rounded-[24px] desktop:rounded-[32px]" />
        </div>
    );
}

function UnreadCart() {
    const t = useTranslations('cart');
    const faults = useTranslations('faults');

    return (
        <Alert className="hidden noscript:flex" variant="destructive">
            <ExclamationMark />
            <AlertContent>
                <p>{faults('general')}</p>
                <PlainLink className="self-start" href={routes.cart}>
                    {t('retry')}
                </PlainLink>
            </AlertContent>
        </Alert>
    );
}

function FailedCart() {
    const t = useTranslations('cart');
    const faults = useTranslations('faults');
    const { cartClient } = useCart();

    return (
        <Alert variant="destructive">
            <ExclamationMark />
            <AlertContent>
                <p>{faults('general')}</p>
                <Button
                    className="self-start"
                    onClick={() => {
                        cartClient.readAgain();
                    }}
                    size="sm"
                >
                    {t('retry')}
                </Button>
            </AlertContent>
        </Alert>
    );
}

function OrderedElsewhere() {
    const t = useTranslations('cart');
    const shop = useTranslations('problems.shop');
    const { orderAddress } = useCart();

    return (
        orderAddress !== null && (
            <Alert className="mb-space-20-24" variant="info">
                <Check />
                <AlertContent>
                    <AlertTitle>{shop('alreadyOrdered')}</AlertTitle>
                    <PlainLink className="self-start" href={orderAddress}>
                        {t('placed')}
                    </PlainLink>
                </AlertContent>
            </Alert>
        )
    );
}

function FilledCart({
    cart,
    isReading,
    orderUrl,
    toldCoupons,
    ...overview
}: OverviewProps & {
    readonly isReading: boolean;
    readonly orderUrl: string;
    readonly toldCoupons: readonly string[];
}) {
    const t = useTranslations('cart');
    const words = useShopWords();

    return (
        <Waiting isWaiting={isReading} look={WaitingLook.Contents}>
            <div className={COLUMNS}>
                <div className="min-w-0">
                    <CartNotices cart={cart} toldCoupons={toldCoupons} />
                    <Enter beat={LINES_BEAT} effect={EntranceEffect.Card}>
                        <LineList cart={cart} />
                        <ArrowLink
                            className="mt-space-16-20"
                            isBack
                            link={{ title: t('goOn'), url: orderUrl }}
                        />
                    </Enter>
                </div>
                <div className="min-w-0 min-[1001px]:sticky min-[1001px]:top-29">
                    <Overview beat={OVERVIEW_BEAT} cart={cart} {...overview} />
                </div>
            </div>
            <CartBar
                canCheckOut={closedText(cart, words) === null}
                totalCents={cart.amounts.total.netCents}
            />
        </Waiting>
    );
}

export function CartScreen({
    customerId,
    depositMode,
    favourites,
    introduction,
    loaded,
    orderUrl,
    showsExtras,
    title,
    toldCoupons,
    trail,
    ...overview
}: CartScreenProps) {
    const common = useTranslations('common');
    const { cart, isReading, state } = useShownCart(loaded, customerId);
    const allDishes: PageLink = {
        title: common('allDishes'),
        url: orderUrl,
    };
    const isEmpty = state === ScreenState.Empty;
    const isNew = cart !== null && isNewCart(cart);
    useMeasuredPage(cart, isReading);
    useLineFocus();

    return (
        <>
            <Panel tone={PanelTone.Sand}>
                <Trail beat={TRAIL_BEAT} links={trail} />
                <OrderedElsewhere />
                {isEmpty ? (
                    <EmptyCart orderUrl={orderUrl} />
                ) : (
                    <Heading
                        count={cart?.count ?? null}
                        introduction={introduction}
                        title={title}
                    />
                )}
                {state === ScreenState.Reading && (
                    <>
                        <WaitingCart />
                        <UnreadCart />
                    </>
                )}
                {state === ScreenState.Failed && <FailedCart />}
                {cart !== null && (
                    <FilledCart
                        {...overview}
                        cart={cart}
                        isReading={isReading}
                        orderUrl={orderUrl}
                        toldCoupons={toldCoupons}
                    />
                )}
                <ChangeStatus />
                <ArrivedMessages />
            </Panel>
            {(isEmpty || isNew) && (
                <CartFavourites
                    depositMode={depositMode}
                    dishes={favourites}
                    link={allDishes}
                />
            )}
            {showsExtras && cart !== null && !isNew && (
                <CartExtras
                    depositMode={depositMode}
                    dishes={cart.extras}
                    link={allDishes}
                />
            )}
        </>
    );
}
