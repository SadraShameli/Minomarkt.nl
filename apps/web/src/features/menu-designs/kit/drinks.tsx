import { groupedBy } from '@minomarkt/shared/grouped';
import { directionOfText } from '@minomarkt/shared/isolated';
import Image from 'next/image';
import { Fragment } from 'react';

import type { MenuItem } from '~/features/menu-designs/menu/menu-item';
import { cn } from '~/lib/utils';

import { Box } from './boxes';
import { PriceText, SectionTitle } from './items';

const SEPARATOR = '\u00A0·';
const MOST_PHOTOS = 4;
const PHOTO_SIZES = '64px';

interface DrinksBoxProps {
    readonly className?: string | undefined;
    readonly items: readonly MenuItem[];
    readonly title: string;
}

export function DrinksBox({ className, items, title }: DrinksBoxProps) {
    if (items.length === 0) {
        return null;
    }
    const photos = items
        .flatMap(({ id, image }) => (image === null ? [] : [{ id, image }]))
        .slice(0, MOST_PHOTOS);
    const rows = groupedBy(items, ({ price }) =>
        Object.values(price).join('|'),
    );

    return (
        <Box
            className={cn('gap-[calc(12*var(--kit-fit-unit))]', className)}
            isRaised
        >
            <div className="flex items-center justify-between gap-[calc(23*var(--kit-unit))]">
                <SectionTitle title={title} />
                <span
                    aria-hidden
                    className="flex items-end gap-[calc(8*var(--kit-unit))]"
                >
                    {photos.map(({ id, image }) => (
                        <span
                            className="relative block h-[calc(62*var(--kit-fit-unit))] w-[calc(46*var(--kit-fit-unit))] overflow-hidden rounded-[4px]"
                            key={id}
                        >
                            <Image
                                alt=""
                                className="object-cover"
                                fill
                                loading="eager"
                                sizes={PHOTO_SIZES}
                                src={image.address}
                            />
                        </span>
                    ))}
                </span>
            </div>
            <div className="grid gap-[calc(8*var(--kit-unit))]">
                {[...rows].map(([key, drinks]) => (
                    <div
                        className="grid grid-cols-[calc(85*var(--kit-fit-unit))_1fr] gap-[calc(23*var(--kit-fit-unit))] text-[length:max(var(--kit-letter-min),calc(25*var(--kit-fit-unit)))] leading-[1.35]"
                        key={key}
                    >
                        <span className="text-kit-heading font-bold tabular-nums">
                            {drinks[0] && <PriceText price={drinks[0].price} />}
                        </span>
                        <span className="text-kit-ink font-medium">
                            {drinks.map(({ id, title: name }, place) => (
                                <Fragment key={id}>
                                    <span className="whitespace-nowrap">
                                        <bdi dir={directionOfText(name)}>
                                            {name}
                                        </bdi>
                                        {place < drinks.length - 1 && SEPARATOR}
                                    </span>{' '}
                                </Fragment>
                            ))}
                        </span>
                    </div>
                ))}
            </div>
        </Box>
    );
}
