import type { Dish, Package } from '@minomarkt/shared/shapes/catalogue';
import Link from 'next/link';

import { PhotoMark } from '~/components/motion/photo-opens';
import { measureTitle } from '~/components/page/title-measure';
import { Card } from '~/components/ui/card';
import { packageNeedsChoices } from '~/features/dish';
import { cn } from '~/lib/utils';

import { DishPhoto } from './dish-photo';
import { OrderButton } from './order-button';
import { PackagePrice, PackageSaving } from './package-price';
import { PHOTO_SIZES, type PhotoPlace } from './photo-sizes';

export const PackageTone = {
    Dark: 'dark',
    Sand: 'sand',
    Terra: 'terra',
} as const;

export type PackageTone = (typeof PackageTone)[keyof typeof PackageTone];

export type PackedDish = Pick<
    Dish,
    'address' | 'choiceGroups' | 'id' | 'name' | 'photo'
>;

export interface PackageLook {
    readonly isAlone: boolean;
    readonly isFlipped: boolean;
    readonly isInRow: boolean;
    readonly isWide: boolean;
    readonly photoPlace: PhotoPlace;
    readonly tone: PackageTone;
}

interface PackageCardProps {
    readonly dishes: readonly PackedDish[];
    readonly heading?: 'h2' | 'h3';
    readonly isFirst?: boolean;
    readonly look: PackageLook;
    readonly offered: Package;
}

interface CardDishProps {
    readonly dish: PackedDish;
    readonly isWide: boolean;
    readonly order: number;
    readonly pieces: number;
    readonly tone: PackageTone;
}

const LIST_TONES = [
    PackageTone.Sand,
    PackageTone.Dark,
    PackageTone.Terra,
] as const;

const MANY_DISHES = 5;
const WIDE_SHAPE = 1.2;
const NORMAL_SHAPE = 1.5;

const TONES: Readonly<Record<PackageTone, string>> = {
    [PackageTone.Dark]: 'bg-primary-950 text-white focus-on-dark',
    [PackageTone.Sand]:
        'bg-primary-200 text-primary-950 [--focus-ring:var(--color-primary-700)]',
    [PackageTone.Terra]: 'bg-primary-700 text-white focus-on-dark',
};

const LIST_ROOM =
    '[--card-padding:18px] [--card-title:29px] desktop:[--card-padding:36px] narrow:[--card-padding:26px]';

const LIST_TITLE = 'desktop:[--card-title:clamp(32px,3.1vw,46px)]';

const LIST_TITLE_WIDE =
    'desktop:[--card-title:clamp(40px,4.4vw,68px)] narrow:[--card-title:clamp(32px,3.6vw,42px)]';

const ROW_ROOM =
    '[--card-padding:18px] [--card-title:25px] short:[--card-padding:16px] short:[--card-title:20px] desktop:[--card-padding:28px] narrow:[--card-padding:20px] narrow:lowest:[--card-padding:18px] min-[1181px]:[@media(max-height:960px)]:[--card-padding:24px] min-[1181px]:[@media(max-height:700px)]:[--card-padding:18px]';

const ROW_TITLE =
    'desktop:[--card-title:36px] desktop:[@media(max-height:960px)]:[--card-title:28px] desktop:[@media(max-height:700px)]:[--card-title:24px]';

const ALONE_TITLE =
    'desktop:[--card-title:clamp(32px,3.6vw,52px)] desktop:[@media(max-height:700px)]:[--card-title:32px]';

const WIDE_COLUMNS =
    'desktop:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] narrow:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]';

const ALONE_COLUMNS =
    '[--card-square:min(44vw,500px,100svh-270px)] desktop:grid-cols-[calc(var(--card-square)+14px)_minmax(0,1fr)]';

export function looksInList(count: number): PackageLook[] {
    const group = LIST_TONES.length;
    return Array.from({ length: count }, (_, index) => {
        const place = index % group;
        const isWide = place === 0 || (place === 1 && index === count - 1);
        const isFlipped = index % (group * 2) === group;
        const widePlace = isFlipped
            ? 'packageInListWideFlipped'
            : 'packageInListWide';
        return {
            isAlone: false,
            isFlipped,
            isInRow: false,
            isWide,
            photoPlace: isWide ? widePlace : 'packageInList',
            tone: LIST_TONES[place] ?? PackageTone.Sand,
        };
    });
}

export function looksInRow(
    count: number,
    tones: readonly PackageTone[] = [PackageTone.Sand, PackageTone.Dark],
): PackageLook[] {
    const isAlone = count === 1;
    const sharedPlace = count === 2 ? 'packageInRowOfTwo' : 'packageInRow';
    return Array.from({ length: count }, (_, index) => ({
        isAlone,
        isFlipped: false,
        isInRow: true,
        isWide: isAlone,
        photoPlace: isAlone ? 'packageInRowOfOne' : sharedPlace,
        tone: tones[index % tones.length] ?? PackageTone.Sand,
    }));
}

function titleSize({ isAlone, isInRow, isWide }: PackageLook): string {
    if (isAlone) {
        return ALONE_TITLE;
    }
    if (isInRow) {
        return ROW_TITLE;
    }
    return isWide ? LIST_TITLE_WIDE : LIST_TITLE;
}

function bodyRoom({ isFlipped, isInRow, isWide }: PackageLook): string {
    return cn(
        'pt-space-20 desktop:pt-7',
        isWide && 'desktop:p-11 narrow:px-5 narrow:pt-6 narrow:pb-7',
        isFlipped && 'narrow:pl-[26px]',
        isInRow &&
            'short:pt-3 desktop:pt-6 desktop:[@media(max-height:960px)]:pt-space-16',
    );
}

function CardDish({ dish, isWide, order, pieces, tone }: CardDishProps) {
    const name = `${pieces}× ${dish.name}`;

    return (
        <li>
            <Link
                aria-label={name}
                className="flex items-center gap-space-12 leading-[1.2] font-semibold"
                href={`/product/${dish.address}/`}
                title={name}
            >
                <span className="relative flex-none">
                    <DishPhoto
                        className="w-[min(var(--card-dish),20cqi-0.8*var(--card-dish-gap))] [--photo-corner:14px] desktop:[--photo-corner:18px]"
                        order={order}
                        photo={dish.photo}
                        sizes={PHOTO_SIZES.packageCardDish}
                    />
                    {pieces > 1 && (
                        <PhotoMark
                            className={cn(
                                'absolute -top-[7px] -right-2 grid h-[max(var(--spacing-size-24),1.4em)] min-w-size-28 place-items-center rounded-pill bg-primary-700 px-1.5 text-[14px] leading-none font-extrabold text-white',
                                tone === PackageTone.Terra && 'bg-primary-950',
                            )}
                            order={order}
                        >
                            {pieces}×
                        </PhotoMark>
                    )}
                </span>
                <span
                    className={cn(
                        'hidden',
                        isWide ? '@min-[380px]:block' : '@min-[460px]:block',
                    )}
                >
                    <span className="link-line">{dish.name}</span>
                </span>
            </Link>
        </li>
    );
}

export function PackageCard({
    dishes,
    heading: Heading = 'h3',
    isFirst = false,
    look,
    offered,
}: PackageCardProps) {
    const { isAlone, isFlipped, isInRow, isWide, photoPlace, tone } = look;
    const address = `/pakketten/${offered.address}/`;
    const wideShape = isAlone ? 1 : WIDE_SHAPE;
    const packed = offered.items
        .toSorted((one, other) => one.position - other.position)
        .flatMap(({ dishId, id, pieces }) => {
            const dish = dishes.find((known) => known.id === dishId);
            return dish ? [{ dish, id, pieces }] : [];
        });
    const choices = packed.map(({ dish: { choiceGroups, id } }) => ({
        choiceGroups,
        id,
    }));

    return (
        <Card
            className={cn(
                'h-full w-full min-w-0 gap-0 overflow-clip rounded-[28px] p-0 [--card-dish-gap:8px] [--card-dish:52px] desktop:[--card-dish-gap:10px] desktop:[--card-dish:58px] desktop:data-[size=default]:rounded-[44px] desktop:data-[size=default]:p-0',
                TONES[tone],
                isInRow ? ROW_ROOM : LIST_ROOM,
                titleSize(look),
                isWide && 'desktop:grid desktop:items-center',
                isWide && (isAlone ? ALONE_COLUMNS : WIDE_COLUMNS),
            )}
            role="article"
        >
            <Link
                aria-hidden
                className={cn(
                    'block p-[9px] pb-0 desktop:p-3.5 desktop:pb-0',
                    isWide &&
                        "desktop:grid desktop:self-stretch desktop:pr-0 desktop:pb-3.5 desktop:before:[grid-area:1/1] desktop:before:pt-[calc(100%/1.5)] desktop:before:content-['']",
                    isFlipped && 'desktop:order-2 desktop:pr-3.5 desktop:pl-0',
                    isAlone && 'desktop:before:pt-[100%]',
                )}
                href={address}
                tabIndex={-1}
            >
                <DishPhoto
                    className={cn(
                        'aspect-3/2 [--photo-corner:19px] desktop:[--photo-corner:30px]',
                        isAlone && 'aspect-square',
                        isWide &&
                            'desktop:aspect-auto desktop:h-0 desktop:min-h-full desktop:[grid-area:1/1]',
                    )}
                    isFirst={isFirst}
                    photo={
                        isWide
                            ? (offered.squarePhoto ?? offered.photo)
                            : offered.photo
                    }
                    shape={isWide ? wideShape : NORMAL_SHAPE}
                    sizes={PHOTO_SIZES[photoPlace]}
                />
            </Link>
            <div
                className={cn(
                    '@container flex flex-1 flex-col items-start px-(--card-padding) pb-(--card-padding)',
                    bodyRoom(look),
                )}
            >
                <PackageSaving offered={offered} />
                <Heading
                    className={cn(
                        'mb-[11px] text-[length:min(var(--card-title),12cqi)] leading-[0.98] font-extrabold tracking-[-0.03em] text-balance desktop:mb-3.5',
                        offered.savingCents > 0 && 'mt-3 desktop:mt-4',
                        measureTitle(offered.name).endsWithAmount &&
                            'text-wrap',
                    )}
                >
                    <Link className="tap-target" href={address}>
                        <span className="link-line link-line-strong">
                            {offered.name}
                        </span>
                    </Link>
                </Heading>
                <ul
                    aria-label="In dit pakket"
                    className={cn(
                        'mt-auto mb-4 flex flex-wrap gap-(--card-dish-gap) desktop:mb-6',
                        isWide
                            ? '@min-[380px]:grid @min-[380px]:w-full @min-[380px]:grid-cols-2 @min-[380px]:gap-x-space-18 @min-[380px]:gap-y-space-12'
                            : '@min-[460px]:grid @min-[460px]:w-full @min-[460px]:grid-cols-2 @min-[460px]:gap-x-space-18 @min-[460px]:gap-y-space-12',
                        !isWide &&
                            packed.length >= MANY_DISHES &&
                            '@min-[460px]:grid-cols-3',
                    )}
                >
                    {packed.map(({ dish, id, pieces }, index) => (
                        <CardDish
                            dish={dish}
                            isWide={isWide}
                            key={id}
                            order={index + 1}
                            pieces={pieces}
                            tone={tone}
                        />
                    ))}
                </ul>
                <div
                    className={cn(
                        'mt-auto flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-space-12',
                        isWide &&
                            'desktop:justify-start desktop:gap-x-[clamp(21px,12cqi-25px,28px)] desktop:gap-y-[18px]',
                    )}
                >
                    <PackagePrice
                        className="flex-col-reverse flex-nowrap items-start"
                        offered={offered}
                    />
                    <OrderButton
                        className="px-space-20"
                        dishes={choices}
                        offered={offered}
                        size="sm"
                        variant={
                            tone === PackageTone.Terra ? 'dark' : 'default'
                        }
                    >
                        {packageNeedsChoices(offered, choices)
                            ? 'Stel samen'
                            : 'In winkelmandje'}
                        <span className="sr-only"> {offered.name}</span>
                    </OrderButton>
                </div>
            </div>
        </Card>
    );
}
