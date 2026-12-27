import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import type { menucardSettings } from '~/content/designs/menucard';
import type { DesignSource } from '~/features/menu-designs/designs/design';
import { Legend } from '~/features/menu-designs/kit/items/index';
import { ShopLogo } from '~/features/menu-designs/kit/photos';
import { Sheet } from '~/features/menu-designs/kit/sheet';
import type { Business } from '~/features/menu-designs/menu/business';
import { withDots } from '~/features/menu-designs/words';
import { cn } from '~/lib/utils';

export type CardSource = DesignSource<typeof menucardSettings>;

export const CARD =
    'flex [--kit-item-meta-leading:1.2] [--kit-item-meta-size:10.5px] [--kit-item-padding:2px] [--kit-item-price-gap:4px] [--kit-scale:0.43] [--kit-title-color:var(--kit-ink)] [--kit-title-size:18px]';

export const LABEL =
    'text-[length:calc(12px*var(--kit-letter-fit,1))] font-bold text-kit-heading';

export const QUIET =
    'text-[length:calc(12px*var(--kit-letter-fit,1))] leading-[1.35] font-medium text-kit-quiet';

export const STRONG =
    'text-[length:calc(13px*var(--kit-letter-fit,1))] leading-[1.3] font-semibold text-kit-ink';

const TWO_COLUMNS =
    'grid grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] gap-x-[9px]';

function CardFooter({ business }: { readonly business: Business }) {
    const t = useTranslations('menuSheets');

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
                        t('halal'),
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

export function CardPage({ aside, business, children, title }: CardPageProps) {
    return (
        <Sheet className={cn(CARD, 'flex-col gap-[14px] p-[40px]')}>
            <header className={cn(TWO_COLUMNS, 'items-end')}>
                <div className="flex min-w-0 items-end gap-[14px]">
                    <h1
                        className="overflow-hidden pb-[0.08em] rtl:-mt-[0.16em] rtl:-mb-[0.06em] rtl:pt-[0.16em] rtl:pb-[0.16em] text-[length:calc(44px*var(--kit-title-fit,1))] leading-[0.9] font-bold tracking-[-0.03em] whitespace-nowrap text-kit-ink"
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
            className="border-s border-dotted border-kit-line-strong"
        />
    );
}
