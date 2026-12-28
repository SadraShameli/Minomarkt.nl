import { useTranslations } from 'next-intl';
import Image from 'next/image';

import type { MotionStyle } from '~/components/motion/timing';
import type { classicSettings } from '~/content/designs/classic';
import type { DesignValues } from '~/features/menu-designs/design-fields';
import {
    ItemName,
    PriceText,
    SidePrice,
} from '~/features/menu-designs/kit/items/index';
import type { MenuCategory } from '~/features/menu-designs/menu/menu-data';
import {
    longestOf,
    type MenuItem,
    priceForSize,
} from '~/features/menu-designs/menu/menu-item';
import { cn } from '~/lib/utils';

import { BlockKind, type FlowBlock } from './flow';

export type ClassicValues = DesignValues<typeof classicSettings>;

interface BlockViewProps {
    readonly block: FlowBlock;
    readonly gap?: number;
    readonly values: ClassicValues;
}

interface DishProps {
    readonly columns: readonly string[];
    readonly item: MenuItem;
    readonly values: ClassicValues;
}

const PHOTO_SIZES = '640px';

const PRICE =
    'w-[calc(66*var(--kit-unit))] text-end text-[length:calc(20*var(--kit-unit))] font-bold whitespace-nowrap text-kit-heading tabular-nums';

function Heading({
    category: { image, name },
    values,
}: {
    readonly category: MenuCategory;
    readonly values: ClassicValues;
}) {
    return (
        <div className="flex flex-col gap-[calc(14*var(--kit-unit))]">
            {values.classic_show_images && image && (
                <div className="relative aspect-4/3 w-full overflow-hidden rounded-[16px]">
                    <Image
                        alt={image.alternativeText}
                        className="object-cover"
                        fill
                        loading="eager"
                        sizes={PHOTO_SIZES}
                        src={image.address}
                    />
                </div>
            )}
            <h3 className="text-kit-ink text-[length:calc(26*var(--kit-unit))] leading-[1.2] font-bold text-balance">
                {name}
            </h3>
        </div>
    );
}

function Sizes({ columns }: { readonly columns: readonly string[] }) {
    const letters: MotionStyle = {
        '--size-letters': String(longestOf(columns)),
    };

    return (
        columns.length > 0 && (
            <div
                className="flex flex-none justify-end gap-[calc(18*var(--kit-unit))]"
                style={letters}
            >
                {columns.map((size) => (
                    <span
                        className="text-kit-quiet w-[calc(66*var(--kit-unit))] text-end text-[length:min(calc(15*var(--kit-unit)),calc(66*var(--kit-unit)/(0.55*var(--size-letters))))] font-semibold"
                        key={size}
                    >
                        <bdi>{size}</bdi>
                    </span>
                ))}
            </div>
        )
    );
}

function Dish({ columns, item, values }: DishProps) {
    const t = useTranslations('common.dish');

    return (
        <div className="flex flex-col gap-[calc(3*var(--kit-unit))]">
            <div className="flex items-baseline justify-between gap-[calc(16*var(--kit-unit))]">
                <h4
                    className={cn(
                        'text-kit-ink min-w-0 flex-1 text-[length:calc(20*var(--kit-unit))] leading-[1.2] font-semibold [&_[data-slot=side-price]]:normal-case',
                        values.classic_uppercase_names && 'uppercase',
                    )}
                >
                    <ItemName item={item} /> <SidePrice item={item} />
                </h4>
                {columns.length > 0 ? (
                    <span className="flex flex-none gap-[calc(18*var(--kit-unit))]">
                        {columns.map((size) => (
                            <span className={PRICE} key={size}>
                                {priceForSize(item, size)}
                            </span>
                        ))}
                    </span>
                ) : (
                    <span className={PRICE}>
                        <PriceText price={item.price} />
                    </span>
                )}
            </div>
            {item.description !== '' && (
                <p className="text-kit-quiet text-[length:calc(15*var(--kit-unit))] text-pretty">
                    {item.description}
                </p>
            )}
            {values.classic_show_allergens && item.allergens !== '' && (
                <p className="text-kit-quiet text-[length:calc(12*var(--kit-unit))] text-pretty">
                    <span className="font-bold">{t('allergens')}</span>{' '}
                    {item.allergens}
                </p>
            )}
        </div>
    );
}

function BlockContent({ block, values }: Omit<BlockViewProps, 'gap'>) {
    const t = useTranslations('menuSheets');

    switch (block.kind) {
        case BlockKind.Heading: {
            return <Heading category={block.category} values={values} />;
        }
        case BlockKind.Sizes: {
            return <Sizes columns={block.columns} />;
        }
        case BlockKind.Continued: {
            return (
                <div className="flex flex-col gap-[calc(12*var(--kit-unit))]">
                    <span className="text-kit-quiet text-[length:calc(20*var(--kit-unit))] leading-[calc(31.2*var(--kit-unit))] font-bold">
                        {t('continued', { title: block.category.name })}
                    </span>
                    <Sizes columns={block.columns} />
                </div>
            );
        }
        case BlockKind.Dish: {
            return (
                <Dish
                    columns={block.columns}
                    item={block.item}
                    values={values}
                />
            );
        }
    }
}

export function BlockView({ block, gap = 0, values }: BlockViewProps) {
    const room: MotionStyle = { '--block-gap': `${gap}px` };

    return (
        <div
            className="mt-(--block-gap)"
            data-slot={`classic-${block.kind}`}
            style={room}
        >
            <BlockContent block={block} values={values} />
        </div>
    );
}
