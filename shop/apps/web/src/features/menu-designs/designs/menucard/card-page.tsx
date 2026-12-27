import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';

import { Legend } from '~/features/menu-designs/kit/items/index';
import { ShopLogo } from '~/features/menu-designs/kit/photos';
import { Sheet } from '~/features/menu-designs/kit/sheet';
import type { Business } from '~/features/menu-designs/menu/business';
import { word } from '~/features/menu-designs/words';
import { CARD, withDots } from './looks';

const TWO_COLUMNS =
    'grid grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] gap-x-[9px]';

function CardFooter({ business }: { readonly business: Business }) {
    return (
        <footer className="flex items-center justify-between gap-[16px] border-t border-kit-line-strong pt-[8px]">
            <Legend isFoot />
            <span className="flex items-center gap-[14px]">
                <ShopLogo
                    business={business}
                    className="block h-[26px] w-auto"
                />
                <span className="text-[12px] font-semibold text-kit-quiet">
                    {withDots([
                        word('halal_promise'),
                        business.phone,
                        business.siteHost,
                    ])}
                </span>
            </span>
        </footer>
    );
}

interface CardPageProps {
    readonly aside: ReactNode;
    readonly business: Business;
    readonly children: ReactNode;
    readonly title: string;
}

export function CardPage({
    aside,
    business,
    children,
    title,
}: CardPageProps) {
    return (
        <Sheet className={cn(CARD, 'flex-col gap-[14px] p-[40px]')}>
            <header className={cn(TWO_COLUMNS, 'items-end')}>
                <div className="flex min-w-0 items-end gap-[14px]">
                    <h1
                        className="overflow-hidden pb-[0.08em] text-[length:calc(44px*var(--kit-title-fit,1))] leading-[0.9] font-bold tracking-[-0.03em] whitespace-nowrap text-kit-ink"
                        data-fit-title
                    >
                        {title}
                    </h1>
                </div>
                <div className="col-start-3 flex min-w-0 justify-end">
                    {aside}
                </div>
            </header>
            <div className={cn(TWO_COLUMNS, 'min-h-0 flex-[1_1_0%]')}>
                {children}
            </div>
            <CardFooter business={business} />
        </Sheet>
    );
}

export function CardColumn({ children }: { readonly children: ReactNode }) {
    return (
        <div
            className="flex min-h-0 min-w-0 flex-col gap-[calc(16px*var(--kit-fit,1))] overflow-hidden"
            data-fit-column
        >
            {children}
        </div>
    );
}

export function CardDivider() {
    return (
        <span
            aria-hidden
            className="border-l border-dotted border-kit-line-strong"
        />
    );
}
