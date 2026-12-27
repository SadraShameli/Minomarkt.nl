import {
    type MenuItem,
    priceForSize,
} from '~/features/menu-designs/menu/menu-item';
import { cn } from '~/lib/utils';

import { ItemName } from './item-name';
import { PriceText } from './price-text';
import { SidePrice } from './side-price';

interface ItemRowProps {
    readonly columns: readonly string[];
    readonly isLarge: boolean;
    readonly item: MenuItem;
}

export function ItemRow({ columns, isLarge, item }: ItemRowProps) {
    return (
        <div
            className={cn(
                'grid grid-cols-[1fr_auto] gap-x-[calc(16*var(--kit-fit-unit))] gap-y-[calc(2*var(--kit-fit-unit))]',
                isLarge
                    ? 'py-[calc(4*var(--kit-fit-unit))] [--kit-name-start:30]'
                    : 'py-[calc(var(--kit-item-padding,calc(8*var(--kit-unit)))*var(--kit-fit,1))]',
            )}
            data-slot="item"
        >
            <div className="flex min-w-0 items-baseline gap-[calc(12*var(--kit-fit-unit))]">
                <span
                    className="min-w-0 text-[length:var(--kit-name-letters)] leading-(--kit-item-leading,1.2) font-semibold wrap-break-word text-kit-ink"
                    data-fit-name
                >
                    <ItemName item={item} />
                </span>
                <SidePrice item={item} />
                <span
                    aria-hidden
                    className="min-w-[calc(16*var(--kit-fit-unit))] flex-[1_1_0%] self-center border-b-[length:calc(3*var(--kit-unit))] border-dotted border-kit-line [[data-slot=side-price]+&]:min-w-0"
                />
            </div>
            <span className="col-start-2 row-start-1 flex gap-(--kit-price-gap) self-baseline text-[length:var(--kit-name-letters)] leading-(--kit-item-leading,1.2) font-bold whitespace-nowrap text-kit-heading tabular-nums">
                {columns.length > 0 ? (
                    columns.map((size) => (
                        <span
                            className="w-(--kit-price-column) text-right"
                            key={size}
                        >
                            {priceForSize(item, size)}
                        </span>
                    ))
                ) : (
                    <span>
                        <PriceText price={item.price} />
                    </span>
                )}
            </span>
            {item.description !== '' && (
                <p
                    className="col-span-full text-[length:max(var(--kit-letter-min),calc(var(--kit-item-meta-size,calc(23*var(--kit-unit)))*var(--kit-fit,1)))] leading-(--kit-item-meta-leading,1.3) text-pretty text-kit-quiet"
                    data-slot="item-text"
                >
                    {item.description}
                </p>
            )}
        </div>
    );
}
