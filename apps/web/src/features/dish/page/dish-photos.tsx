'use client';

import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import {
    canBeOrdered,
    DishDiscount,
    DishPhoto,
    PHOTO_SIZES,
    SaveDish,
    useDishNow,
} from '~/features/menu';
import { cn } from '~/lib/utils';

import type { PageDish } from './page-dish';

interface DishPhotosProps {
    readonly dish: PageDish;
    readonly isLong: boolean;
}

const CHOICES_BEAT = 10;

const PLACE =
    'grid justify-items-center gap-space-12-14 max-desktop:mb-[calc(14px-var(--words-air)/3)] max-desktop:min-h-0 max-desktop:flex-[0_1_var(--photo-height)] max-desktop:justify-items-start max-desktop:[--photo-height:min(100vw-2*var(--spacing-gutter),100svh-var(--photo-room))] max-desktop:[--photo-room:448px] max-desktop:[container-type:size] max-desktop:[place-content:center_start] beside:mb-0 beside:h-[44vw] short:[--photo-room:400px] smallest:[--photo-room:424px] desktop:self-start upright:self-center';

const WITH_CHOICES =
    'max-desktop:basis-[calc(var(--photo-height)+66px)] max-desktop:gap-[9px] beside:h-[calc(44vw+66px)]';

const BESIDE_LONG_WORDS =
    'max-desktop:h-(--photo-height) max-desktop:flex-none beside:h-[44vw]';

const WITH_MORE_NOTICES =
    'smallest:group-has-[[data-slot=notices]>:nth-child(2)]/opening:h-[110px] smallest:group-has-[[data-slot=notices]>:nth-child(2)]/opening:flex-none';

const ONE_PHOTO =
    'w-[min(100cqw,100cqh)] short:[--photo-missing:calc(var(--photo-height)-min(100cqw,100cqh))] short:supports-[width:round(up,1px,1px)]:w-[calc(var(--photo-height)-round(up,var(--photo-missing),44px))] desktop:w-(--photo-size)';

const PHOTO_ABOVE_CHOICES =
    'w-[min(100cqw,100cqh-66px)] desktop:w-[calc(var(--photo-size)-86px)]';

const CHOICE =
    'block size-12 rounded-[14px] bg-white p-1 transition-[background-color,box-shadow] hover:bg-primary-300 aria-pressed:bg-white aria-pressed:ring-3 aria-pressed:ring-primary-950 aria-pressed:hover:bg-primary-300 desktop:size-[72px] desktop:rounded-[22px] desktop:p-1.5 large-text:h-12';

function isUnavailable({ availability }: PageDish): boolean {
    return (
        !canBeOrdered({ availability }) &&
        availability !== DishAvailability.NoPrice
    );
}

export function DishPhotos({ dish: shown, isLong }: DishPhotosProps) {
    const t = useTranslations('dish');
    const dish = useDishNow(shown);
    const [first] = dish.photos;
    const [wantedId, setWantedId] = useState(first?.id);
    const [shownId, setShownId] = useState(first?.id);
    const latest = useRef(first?.id);
    const frame = useRef<HTMLDivElement>(null);
    const hasChoices = dish.photos.length > 1;

    async function choose(id: string): Promise<void> {
        latest.current = id;
        setWantedId(id);
        const picture = frame.current?.querySelector<HTMLImageElement>(
            `[data-photo="${CSS.escape(id)}"] img`,
        );
        if (picture) {
            picture.loading = 'eager';
            try {
                await picture.decode();
            } catch (error) {
                reportError(error);
            }
        }
        if (latest.current === id) {
            setShownId(id);
        }
    }

    return (
        <div
            className={cn(
                PLACE,
                hasChoices && WITH_CHOICES,
                isLong && BESIDE_LONG_WORDS,
                WITH_MORE_NOTICES,
            )}
        >
            <Enter
                beat={0}
                className={cn(
                    'relative aspect-square min-h-0 min-w-0 [--photo-corner:24px] desktop:[--photo-corner:44px] desktop:[--wishlist-gap:16px]',
                    hasChoices ? PHOTO_ABOVE_CHOICES : ONE_PHOTO,
                )}
                effect={EntranceEffect.Drawing}
                ref={frame}
            >
                <DishDiscount
                    className="absolute start-3 top-3 z-1 desktop:start-5 desktop:top-5 desktop:rounded-[13px] desktop:px-3 desktop:py-2 desktop:text-[22px]"
                    dish={dish}
                />
                {first === undefined ? (
                    <DishPhoto
                        className={cn(isUnavailable(dish) && 'opacity-50')}
                        photo={null}
                        sizes={PHOTO_SIZES.dishPage}
                    />
                ) : (
                    dish.photos.map((photo, place) => (
                        <div
                            data-photo={photo.id}
                            hidden={photo.id !== shownId}
                            key={photo.id}
                        >
                            <DishPhoto
                                className={cn(
                                    isUnavailable(dish) && 'opacity-50',
                                )}
                                isFirst={place === 0}
                                photo={{
                                    ...photo,
                                    alternativeText:
                                        photo.alternativeText || dish.name,
                                }}
                                sizes={PHOTO_SIZES.dishPage}
                            />
                        </div>
                    ))
                )}
                <SaveDish dish={dish} />
            </Enter>
            {hasChoices && (
                <Enter
                    beat={CHOICES_BEAT}
                    className="justify-center gap-space-9-10 desktop:gap-space-9-10 short:group-has-[[data-slot=notices]>:nth-child(2)]/opening:hidden"
                    effect={EntranceEffect.Rise}
                    render={
                        <ToggleGroup
                            aria-label={t('photos')}
                            onValueChange={([id]) => {
                                if (id !== undefined) {
                                    void choose(id);
                                }
                            }}
                            value={wantedId === undefined ? [] : [wantedId]}
                        />
                    }
                >
                    {dish.photos.map((photo, place) => (
                        <ToggleGroupItem
                            aria-label={t('photo', {
                                number: String(place + 1),
                            })}
                            className={CHOICE}
                            key={photo.id}
                            value={photo.id}
                        >
                            <DishPhoto
                                className="size-full [--photo-corner:10px] desktop:[--photo-corner:16px]"
                                order={place}
                                photo={photo}
                                sizes={PHOTO_SIZES.dishPageSmall}
                            />
                        </ToggleGroupItem>
                    ))}
                </Enter>
            )}
        </div>
    );
}
