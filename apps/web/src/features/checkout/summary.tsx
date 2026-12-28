'use client';

import type { CartView } from '@minomarkt/shared/shapes/cart';
import { ChevronDown, ExclamationMark } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Alert, AlertContent } from '~/components/ui/alert';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '~/components/ui/collapsible';
import {
    AmountLines,
    CouponForm,
    GuestPoints,
    MemberPoints,
} from '~/features/cart';
import { holdPlace } from '~/lib/hold-place';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { cn } from '~/lib/utils';

import { SUMMARY_BEAT } from './beats';
import { SummaryDishes } from './summary-dishes';

const FOLDING_MS = 600;
const TITLE_ID = 'jouw-bestelling';

export function Summary({
    cart,
    className,
    faults,
}: {
    readonly cart: CartView;
    readonly className?: string;
    readonly faults: readonly string[];
}) {
    const t = useTranslations('checkout.summary');
    const frame = useTranslations('frame');
    const summary = useRef<HTMLElement>(null);
    const [isOpen, setIsOpen] = useState(false);

    return (
        <Enter
            aria-labelledby={TITLE_ID}
            beat={SUMMARY_BEAT}
            className={cn(
                'min-w-0 rounded-[24px] bg-primary-950 px-4.5 pt-5.25 pb-5 text-white focus-on-dark desktop:rounded-[32px] desktop:px-9 desktop:pt-8 desktop:pb-9 min-[1001px]:sticky min-[1001px]:top-29 narrow:px-7 narrow:pt-7 narrow:pb-7.5',
                className,
            )}
            effect={EntranceEffect.Card}
            ref={summary}
            render={<aside />}
        >
            <div className="mb-space-16-20 flex items-baseline justify-between gap-space-14-16 large-text:flex-wrap">
                <h2
                    className="text-[24px] leading-none font-extrabold tracking-[-0.02em] desktop:text-[34px] min-[1001px]:text-[clamp(27px,2.4vw,34px)] min-[1001px]:whitespace-nowrap"
                    id={TITLE_ID}
                >
                    {t('title')}
                </h2>
                <span className="shrink-0 font-bold">
                    {frame('cartCount', { count: cart.count })}
                </span>
            </div>
            {faults.length > 0 && (
                <Alert className="mb-space-12-14 w-full" variant="destructive">
                    <ExclamationMark />
                    <AlertContent>
                        {faults.map((fault) => (
                            <p key={fault}>{fault}</p>
                        ))}
                        <Link href={routes.cart} prefetch={false}>
                            {t('change')}
                        </Link>
                    </AlertContent>
                </Alert>
            )}
            <Collapsible
                className="mb-space-12-14 border-b-2 border-current/22 pb-space-11-12"
                onOpenChange={setIsOpen}
                open={isOpen}
            >
                <CollapsibleTrigger
                    className="group/contents flex min-h-touch items-center gap-space-9-10 font-bold"
                    onClick={({ currentTarget }) => {
                        if (summary.current) {
                            holdPlace(currentTarget, {
                                duration: FOLDING_MS,
                                within: summary.current,
                            });
                        }
                    }}
                >
                    <ChevronDown className="size-size-18-20 transition-[rotate] duration-300 ease-soft group-aria-expanded/contents:rotate-180" />
                    {t(isOpen ? 'hide' : 'show')}
                </CollapsibleTrigger>
                <CollapsibleContent className="overflow-x-visible">
                    <SummaryDishes cart={cart} />
                </CollapsibleContent>
            </Collapsible>
            <AmountLines cart={cart} />
            <MemberPoints cart={cart} />
            <CouponForm cart={cart} />
            <GuestPoints cart={cart} />
        </Enter>
    );
}
