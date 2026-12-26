import type { Id } from '@minomarkt/shared/shapes/basics';
import type { ReactNode } from 'react';

import type { tableSettings } from '~/content/designs/table';

import { Legend } from '../../kit/items';
import { ShopLogo } from '../../kit/photos';
import { Sheet } from '../../kit/sheet';
import type { Business } from '../../menu/business';
import { word } from '../../words';
import type { DesignSource } from '../design';

export interface CardProps {
    readonly boxed: ReadonlySet<Id>;
    readonly source: DesignSource<typeof tableSettings>;
}

interface CardSheetProps {
    readonly business: Business;
    readonly children: ReactNode;
    readonly hasLogoBelow?: boolean;
    readonly head: ReactNode;
}

export function CardSheet({
    business,
    children,
    hasLogoBelow = false,
    head,
}: CardSheetProps) {
    const details = hasLogoBelow
        ? [word('halal_promise'), business.siteHost, business.phone]
        : [business.addressLine, business.phone];

    return (
        <Sheet className="flex flex-col px-[34px] pt-[28px] pb-[24px] [--kit-item-leading:1.08] [--kit-item-meta-leading:1.1] [--kit-scale:0.52] [--kit-title-color:var(--kit-ink)] [--kit-title-size:20px] [--kit-title-space:6px]">
            {head}
            <div
                className="mt-[12px] flex min-h-0 flex-[1_1_0%] flex-col overflow-hidden"
                data-fit-column
            >
                {children}
            </div>
            <footer className="mt-[12px] flex items-center justify-between gap-[12px] border-t border-kit-line pt-[8px] text-[12px] leading-[1.4] font-medium text-kit-quiet">
                {hasLogoBelow && (
                    <ShopLogo
                        business={business}
                        className="block h-[18px] w-auto"
                    />
                )}
                <Legend />
                <span className="ml-auto">
                    {details.filter((part) => part !== '').join(' · ')}
                </span>
            </footer>
        </Sheet>
    );
}
