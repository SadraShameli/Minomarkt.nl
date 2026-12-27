import { directionOfText, isolated } from '@minomarkt/shared/isolated';
import { useLocale, useTranslations } from 'next-intl';

import {
    dearerSides,
    type MenuItem,
    type MenuPrice,
    priceForSize,
    sizeGroups,
} from '~/features/menu-designs/menu/menu-item';
import { inSentence } from '~/lib/in-sentence';
import { cn } from '~/lib/utils';

import { LabelIcon } from './legend';
import { SizeHeader } from './size-header';

export function PriceText({
    price: { deposit, now, was },
}: {
    readonly price: MenuPrice;
}) {
    return (
        <>
            {was !== '' && (
                <>
                    <del>{was}</del>{' '}
                </>
            )}
            {now}
            {deposit !== '' && <small> {deposit}</small>}
        </>
    );
}

const FIXED_SPACE = '\u00A0';

export function ItemName({ item }: { readonly item: MenuItem }) {
    const t = useTranslations('common.dish.labels');
    if (item.labels.length === 0) {
        return <bdi dir={directionOfText(item.title)}>{item.title}</bdi>;
    }

    return (
        <>
            <bdi dir={directionOfText(item.title)}>{item.title}</bdi>
            <span className="whitespace-nowrap">
                {FIXED_SPACE}
                {item.labels.map((label) => (
                    <span
                        aria-label={t(label)}
                        className="ms-[0.36em] inline-flex size-[0.86em] align-[-0.07em] first:ms-[0.1em]"
                        key={label}
                        role="img"
                    >
                        <LabelIcon className="size-full" label={label} />
                    </span>
                ))}
            </span>
        </>
    );
}

export function SidePrice({ item }: { readonly item: MenuItem }) {
    const locale = useLocale();
    const t = useTranslations('menuSheets.price');

    return dearerSides(item).map(({ label, surcharge }) => (
        <span
            className="flex-none text-[length:max(var(--kit-letter-min),calc(var(--kit-side-size,calc(23*var(--kit-unit)))*var(--kit-fit,1)))] leading-[1.2] font-medium whitespace-nowrap text-kit-quiet"
            data-slot="side-price"
            key={label}
        >
            {t('with', {
                amount: surcharge,
                side: isolated(inSentence(label, locale), locale),
            })}
        </span>
    ));
}

interface ItemRowProps {
    readonly columns: readonly string[];
    readonly isLarge: boolean;
    readonly item: MenuItem;
}

function ItemRow({ columns, isLarge, item }: ItemRowProps) {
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
                            className="w-(--kit-price-column) text-end"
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

interface ItemListProps {
    readonly columns?: readonly string[];
    readonly fillsColumn?: boolean;
    readonly isLarge?: boolean;
    readonly items: readonly MenuItem[];
}

export function ItemList({
    columns = [],
    fillsColumn = false,
    isLarge = false,
    items,
}: ItemListProps) {
    return (
        <div
            className={cn(
                'flex flex-col',
                fillsColumn && 'flex-[1_1_0%] justify-between',
            )}
        >
            {items.map((item) => (
                <ItemRow
                    columns={columns}
                    isLarge={isLarge}
                    item={item}
                    key={item.id}
                />
            ))}
        </div>
    );
}

export function GroupedItems({
    items,
}: {
    readonly items: readonly MenuItem[];
}) {
    return sizeGroups(items).map(({ columns, items: grouped }) => (
        <div
            className="[&+&]:mt-[calc(16*var(--kit-fit-unit))]"
            data-slot="item-group"
            key={columns.join('|')}
        >
            {columns.length > 0 && <SizeHeader columns={columns} hasLine />}
            <ItemList columns={columns} items={grouped} />
        </div>
    ));
}
