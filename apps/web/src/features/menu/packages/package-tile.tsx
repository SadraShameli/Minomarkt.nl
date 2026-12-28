import { conjunctionText } from '@minomarkt/shared/format';
import type {
    Category,
    Dish,
    Package,
} from '@minomarkt/shared/shapes/catalogue';
import { ArrowRight, ShoppingCart, Tag } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { DRAWINGS } from '~/components/drawings';
import { NamedDrawing } from '~/components/drawings/named-drawing';
import type { MotionStyle } from '~/components/motion/timing';
import { measureTitle } from '~/components/page/title-measure';
import { Card } from '~/components/ui/card';
import { drawnDishes, packageToOrder, packedDishes } from '~/features/dish';
import { DishPhoto } from '~/features/menu/dish-photo';
import { OrderButton } from '~/features/menu/order-button';
import { PackagePrice, PackageSaving } from '~/features/menu/package-price';
import { PHOTO_SIZES, type PhotoPlace } from '~/features/menu/photo-sizes';
import { pricedPackage } from '~/features/menu/priced-package';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { PackingBag } from './packing-bag';
import { type TileLook, TileShape, TileTone } from './tile-plan';

interface PackageTileProps {
    readonly categories: readonly Category[];
    readonly dishes: readonly Dish[];
    readonly isFirst: boolean;
    readonly look: TileLook;
    readonly offered: Package;
}

interface ShapeLook {
    readonly buy: string;
    readonly card?: string;
    readonly drawing: string;
    readonly photo: string;
    readonly photoPlace: PhotoPlace;
    readonly photoShape: number;
    readonly price?: string;
    readonly text: string;
    readonly title: string;
}

interface ToneLook {
    readonly button: 'dark' | 'default' | 'secondary';
    readonly card: string;
    readonly count: string;
}

const MOST_PACKED = 3;

const ICON =
    'size-[1.15em] transition-[translate] duration-250 ease-soft motion-safe:group-hover/button:translate-x-1 motion-safe:rtl:group-hover/button:-translate-x-1 max-[380px]:hidden';

const SMALL_BUY =
    'max-desktop:flex-col max-desktop:items-stretch max-desktop:[&>button]:px-1.5';

const SMALL_PHOTO =
    'aspect-square desktop:aspect-auto desktop:min-h-[200px] desktop:flex-1';

const LARGE_PHOTO = 'aspect-5/4 desktop:aspect-auto desktop:min-h-[240px]';

const SHAPES: Readonly<Record<TileShape, ShapeLook>> = {
    [TileShape.Big]: {
        buy: 'desktop:mt-0 desktop:flex-col desktop:flex-nowrap desktop:items-end desktop:pt-0',
        drawing: 'size-[54px]',
        photo: cn(LARGE_PHOTO, 'desktop:flex-1'),
        photoPlace: 'packageTileBig',
        photoShape: 1.5,
        price: '[--price-size:32px] desktop:items-end desktop:[--price-size:38px]',
        text: 'px-3 pt-3.5 pb-2.5 desktop:flex-none desktop:flex-row desktop:gap-5 desktop:px-[18px] desktop:pt-[18px] desktop:pb-3',
        title: '[--fit-size:31px] desktop:[--fit-size:37px]',
    },
    [TileShape.Full]: {
        buy: '',
        card: 'desktop:flex-row',
        drawing: 'size-[54px] desktop:size-[84px]',
        photo: cn(LARGE_PHOTO, 'desktop:flex-[0_0_56%]'),
        photoPlace: 'packageTileFull',
        photoShape: 1.27,
        price: 'desktop:[--price-size:52px]',
        text: 'px-3 pt-3.5 pb-2.5 desktop:py-8 desktop:pe-7 desktop:ps-11',
        title: '[--fit-size:31px] desktop:[--fit-size:60px]',
    },
    [TileShape.Slim]: {
        buy: cn(SMALL_BUY, 'desktop:[&>button]:px-3.5'),
        drawing: 'size-[38px] desktop:size-[46px]',
        photo: SMALL_PHOTO,
        photoPlace: 'packageTileSlim',
        photoShape: 1,
        text: 'px-2 pt-3 pb-1.5 desktop:min-h-[268px] desktop:flex-none desktop:pt-4',
        title: '[--fit-size:20px] desktop:[--fit-size:27px]',
    },
    [TileShape.Wide]: {
        buy: SMALL_BUY,
        card: 'xl:flex-row',
        drawing: 'size-[38px] desktop:size-[46px]',
        photo: cn(SMALL_PHOTO, 'xl:flex-[0_0_47%]'),
        photoPlace: 'packageTileWide',
        photoShape: 1.12,
        text: 'px-2 pt-3 pb-1.5 desktop:min-h-[250px] desktop:flex-none desktop:pt-4 xl:min-h-0 xl:flex-1 xl:pt-3 xl:pe-2.5 xl:pb-2 xl:ps-[22px]',
        title: '[--fit-size:20px] desktop:[--fit-size:27px]',
    },
};

const ON_LIGHT = 'text-primary-950 [--focus-ring:var(--color-primary-700)]';

const TONES: Readonly<Record<TileTone, ToneLook>> = {
    [TileTone.Dark]: {
        button: 'secondary',
        card: 'bg-primary-950 text-white focus-on-dark [&_[data-variant=secondary]:hover]:bg-white',
        count: 'bg-primary-200 text-primary-950',
    },
    [TileTone.Light]: {
        button: 'default',
        card: cn('bg-primary-100', ON_LIGHT),
        count: 'bg-primary-950 text-white',
    },
    [TileTone.Sand]: {
        button: 'default',
        card: cn('bg-primary-200', ON_LIGHT),
        count: 'bg-primary-950 text-white',
    },
    [TileTone.Terra]: {
        button: 'dark',
        card: 'bg-primary-700 text-white focus-on-dark',
        count: 'bg-primary-950 text-white',
    },
};

export function PackageTile({
    categories,
    dishes,
    isFirst,
    look,
    offered,
}: PackageTileProps) {
    const t = useTranslations('common.package');
    const kinds = useTranslations('dish.kinds');
    const locale = useLocale();
    const shape = SHAPES[look.shape];
    const tone = TONES[look.tone];
    const address = routes.package(offered);
    const drawn = drawnDishes(packedDishes(offered, dishes), categories);
    const toOrder = packageToOrder(offered, dishes);
    const { endsWithAmount, longestWord } = measureTitle(offered.name);
    const letters: MotionStyle = { '--longest-word': String(longestWord) };
    const ButtonIcon = toOrder.needsChoices ? ArrowRight : ShoppingCart;

    return (
        <Card
            className={cn(
                'h-full min-w-0 gap-0 rounded-[28px] p-2 desktop:data-[size=default]:rounded-[40px] desktop:data-[size=default]:p-3',
                tone.card,
                shape.card,
            )}
            data-drawing-area=""
            role="article"
        >
            <div className={cn('relative min-w-0', shape.photo)}>
                <Link
                    aria-hidden
                    className="absolute inset-0"
                    href={address}
                    tabIndex={-1}
                >
                    <DishPhoto
                        className="aspect-auto h-full [--photo-closed:16%_24%] [--photo-corner:21px] desktop:[--photo-corner:30px]"
                        isFirst={isFirst}
                        photo={
                            look.shape === TileShape.Big
                                ? (offered.photo ?? offered.squarePhoto)
                                : (offered.squarePhoto ?? offered.photo)
                        }
                        shape={shape.photoShape}
                        sizes={PHOTO_SIZES[shape.photoPlace]}
                    />
                </Link>
                <span
                    className="pointer-events-none absolute start-1.5 top-1.5 desktop:start-2.5 desktop:top-2.5"
                    data-saving=""
                >
                    <PackageSaving
                        className="h-auto gap-1.5 bg-primary-950 py-[5px] text-[14px] leading-[1.2] font-semibold text-white has-[>svg]:ps-2 has-[>svg]:pe-[9px] max-[380px]:has-[>svg]:px-[7px] desktop:py-[7px] desktop:text-[15px] desktop:has-[>svg]:ps-[11px] desktop:has-[>svg]:pe-3.5 max-[380px]:[&>svg]:hidden"
                        icon={<Tag />}
                        offered={pricedPackage(offered)}
                    />
                </span>
            </div>
            <div className={cn('flex min-w-0 flex-1 flex-col', shape.text)}>
                <div className="@container min-w-0 desktop:flex-1">
                    <h2
                        className={cn(
                            'fit-words leading-[1.04] font-extrabold tracking-[-0.03em] text-balance',
                            shape.title,
                            endsWithAmount && 'text-wrap',
                        )}
                        style={letters}
                    >
                        <Link className="tap-target" href={address}>
                            <span className="link-line link-line-strong">
                                {offered.name}
                            </span>
                        </Link>
                    </h2>
                    {drawn.length > 0 && (
                        <>
                            <p
                                className={cn(
                                    'mt-1.25 text-[15px] leading-[1.3] desktop:text-[16px]',
                                    look.shape === TileShape.Full &&
                                        'text-[16px] desktop:mt-3 desktop:text-[21px]',
                                )}
                            >
                                {unbroken(
                                    conjunctionText(
                                        drawn.map(({ count, word }) =>
                                            kinds(word, { count }),
                                        ),
                                        locale,
                                    ),
                                )}
                            </p>
                            <ul
                                aria-hidden
                                className={cn(
                                    'mt-2 flex flex-wrap gap-x-1.5 gap-y-1',
                                    look.shape === TileShape.Full &&
                                        'mt-2.5 gap-2 desktop:mt-6 desktop:gap-3.5',
                                )}
                                data-packed=""
                            >
                                {drawn.map(({ drawing, pieces, word }) => (
                                    <li
                                        className={cn(
                                            'relative',
                                            shape.drawing,
                                        )}
                                        key={word}
                                    >
                                        <NamedDrawing
                                            className="size-full [&_svg]:size-full"
                                            name={drawing}
                                        />
                                        {pieces > 1 && (
                                            <span
                                                className={cn(
                                                    'absolute -end-1 -bottom-[3px] min-w-[21px] rounded-pill px-[5px] text-center text-[14px] leading-[21px] font-bold',
                                                    tone.count,
                                                )}
                                            >
                                                {pieces}
                                            </span>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </div>
                <div
                    className={cn(
                        'mt-auto flex flex-wrap items-end justify-between gap-2.5 pt-3.5',
                        shape.buy,
                    )}
                >
                    <PackagePrice
                        className={cn(
                            'flex-col-reverse flex-nowrap items-start [--price-size:27px] desktop:[--price-size:30px]',
                            shape.price,
                        )}
                        offered={pricedPackage(offered)}
                    />
                    <OrderButton
                        className="gap-[7px] px-[18px]"
                        offered={toOrder}
                        picture={
                            <PackingBag
                                pictures={drawn
                                    .slice(0, MOST_PACKED)
                                    .map(
                                        ({ drawing }) =>
                                            DRAWINGS[drawing].picture,
                                    )}
                            />
                        }
                        size="sm"
                        variant={tone.button}
                    >
                        {t(toOrder.needsChoices ? 'compose' : 'add')}
                        <ButtonIcon
                            className={cn(
                                ICON,
                                toOrder.needsChoices && 'rtl:-scale-x-100',
                            )}
                        />
                        <span className="sr-only"> {offered.name}</span>
                    </OrderButton>
                </div>
            </div>
        </Card>
    );
}
