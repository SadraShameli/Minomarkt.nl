'use client';

import { ArrowUpRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ComponentProps, useRef } from 'react';

import { linkTarget } from '~/components/page/arrow-link';
import { ButtonLink } from '~/components/page/button-link';
import { DELIVERY_PLACE_MARK } from '~/features/measuring';
import { CartLink } from '~/features/menu/cart-link';
import { useOrderActions } from '~/features/menu/order-actions';
import { usePathname } from '~/lib/i18n/navigation';
import { cn } from '~/lib/utils';

import { barLinks, placeOfBar } from './bar-rules';
import { useChosenPages } from './chosen-pages';
import { useBarRoom } from './use-bar-room';
import { useShownMark } from './use-shown-mark';

interface BarProps extends Omit<ComponentProps<'div'>, 'ref'> {
    readonly holds?: boolean;
    readonly isOfPage?: boolean;
}

const WAITING =
    '[@media(scripting:enabled)]:invisible [@media(scripting:enabled)]:animate-late [@media(scripting:enabled)]:opacity-0 motion-safe:[@media(scripting:enabled)]:translate-y-3.5';

export function Bar({
    className,
    holds = false,
    isOfPage = false,
    ...props
}: BarProps) {
    const bar = useRef<HTMLDivElement>(null);
    const isShown = useBarRoom(bar, holds);
    useShownMark(bar, 'data-messages-above', 'bar');
    useShownMark(bar, 'data-page-bar', isOfPage ? '' : null);

    return (
        <div
            className={cn(
                'fixed inset-x-4 bottom-[calc(16px+max(16px,env(safe-area-inset-bottom,0px)))] z-40 mx-auto flex w-fit max-w-[calc(100%-32px)] gap-2 rounded-pill bg-white p-1.5 text-primary-950 shadow-float transition-[opacity,translate,visibility,display] transition-discrete duration-500 ease-soft desktop:bottom-[calc(24px+max(24px,env(safe-area-inset-bottom,0px)))] starting:opacity-0 motion-safe:starting:translate-y-3.5 print:hidden large-text:flex-col large-text:gap-0 large-text:rounded-[28px] [@media(max-height:480px)_and_(min-aspect-ratio:1/2)]:bottom-[calc(12px+env(safe-area-inset-bottom,0px))]',
                isShown === null && WAITING,
                isShown === false &&
                    'invisible opacity-0 motion-safe:translate-y-3.5',
                className,
            )}
            data-messages-above="bar"
            data-page-bar={isOfPage ? '' : undefined}
            inert={isShown === false}
            ref={bar}
            role="group"
            {...props}
        />
    );
}

export function OrderBar({
    deliveryUrl,
    isOrderingOn,
}: {
    readonly deliveryUrl: string;
    readonly isOrderingOn: boolean;
}) {
    const t = useTranslations('frame.bar');
    const pathname = usePathname();
    const pages = useChosenPages();
    const { countOf } = useOrderActions();
    const hasCart = isOrderingOn && countOf() > 0;
    const links = barLinks({
        deliveryUrl,
        isOrderingOn,
        orderText: t('order'),
        pages,
        pathname,
    });
    if (links.length === 0) {
        return null;
    }

    return (
        <Bar
            aria-label={t('label')}
            holds={hasCart}
            className="in-[body:has([data-page-bar],[data-no-order-bar])]:hidden in-[body:has([data-page-bar],[data-no-order-bar],[data-search-tips])]:opacity-0 in-[body:has([data-search-tips])]:invisible short:in-[body:has([data-sign-in-form])]:hidden [@media(max-height:480px)_and_(min-aspect-ratio:1/2)]:hidden"
            role="navigation"
            {...{ [DELIVERY_PLACE_MARK]: placeOfBar(pathname, pages) }}
        >
            {hasCart && <CartLink />}
            {!hasCart &&
                links.map(({ address, isDelivery, text }) => (
                    <ButtonLink
                        className="shrink max-[359px]:px-3.5"
                        key={text}
                        size="bar"
                        variant={isDelivery ? 'outline' : 'dark'}
                        {...linkTarget({
                            opensNewTab: isDelivery,
                            title: text,
                            url: address,
                        })}
                    >
                        {text}
                        {isDelivery && (
                            <ArrowUpRight className="transition-[translate] duration-450 ease-soft motion-safe:group-hover/button:translate-x-[calc(0.14em*var(--forward))] motion-safe:group-hover/button:-translate-y-[0.14em]" />
                        )}
                    </ButtonLink>
                ))}
        </Bar>
    );
}
