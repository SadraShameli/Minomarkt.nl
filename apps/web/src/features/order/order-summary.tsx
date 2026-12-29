import type { OrderView } from '@minomarkt/shared/shapes/order';
import { useTranslations } from 'next-intl';

import {
    type SummaryDish,
    SummaryDishes,
    type SummaryPackage,
} from '~/features/checkout/summary-dishes';
import { cn } from '~/lib/utils';

import { isPackage } from './is-package';
import { OrderAmounts } from './order-amounts';
import {
    type OrderedCopies,
    type OrderedDish,
    orderEntries,
    orderSums,
} from './order-contents';

const TITLE_ID = 'jouw-bestelling';

function dishOf(
    { line, pieces, totalCents }: OrderedDish,
    position: number,
): SummaryDish {
    return { ...line, pieces, position, totalCents, wasPieceCents: null };
}

function packageOf(
    { copies, dishes, ...ordered }: OrderedCopies,
    position: number,
): SummaryPackage {
    return {
        ...ordered,
        lines: dishes.map(dishOf),
        pieces: copies,
        position,
    };
}

function contentsOf(view: OrderView) {
    const entries = orderEntries(view);
    return {
        lines: entries.flatMap((entry, position) =>
            isPackage(entry) ? [] : [dishOf(entry, position)],
        ),
        packages: entries.flatMap((entry, position) =>
            isPackage(entry) ? [packageOf(entry, position)] : [],
        ),
    };
}

export function OrderSummary({
    className,
    view,
}: {
    readonly className?: string;
    readonly view: OrderView;
}) {
    const t = useTranslations('order.cards');

    return (
        <aside
            aria-labelledby={TITLE_ID}
            className={cn(
                'min-w-0 rounded-[24px] bg-primary-950 px-4.5 pt-5.25 pb-5 text-white focus-on-dark desktop:rounded-[32px] desktop:px-9 desktop:pt-8 desktop:pb-9 min-[1001px]:sticky min-[1001px]:top-29 narrow:px-7 narrow:pt-7 narrow:pb-7.5',
                className,
            )}
        >
            <h2
                className="text-[24px] leading-none font-extrabold tracking-[-0.02em] desktop:text-[34px] min-[1001px]:text-[clamp(27px,2.4vw,34px)] min-[1001px]:whitespace-nowrap"
                id={TITLE_ID}
            >
                {t('order')}
            </h2>
            <div className="my-space-12-14 border-b-2 border-current/22 pb-space-11-12">
                <SummaryDishes cart={contentsOf(view)} />
            </div>
            <OrderAmounts sums={orderSums(view)} />
        </aside>
    );
}
