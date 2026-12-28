import { lowestPackagePrice, lowestPrice } from '@minomarkt/money';
import { amountText } from '@minomarkt/shared/amounts';
import {
    type Category,
    type Dish,
    DishCard,
    type Package,
} from '@minomarkt/shared/shapes/catalogue';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { ListName } from '@minomarkt/shared/values/measuring';
import { Check } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { NamedDrawing } from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { PageBar } from '~/components/frame/page-bar';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { type Step, StepList } from '~/components/page/step-list';
import type { TrailLink } from '~/components/page/trail';
import {
    type PackageToOrder,
    packageToOrder,
} from '~/features/dish/package-choices';
import {
    DishAllergens,
    DishLabels,
    DishNotices,
    DishPhoto,
    DishRow,
    PackagePrice,
    PackageRow,
    PackageSaving,
    PHOTO_SIZES,
    RowTitle,
    ShownDish,
} from '~/features/menu';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import {
    type DrawnDishes,
    drawnDishes,
    type PackedDish,
    packedDishes,
    textAfterContents,
} from './package-contents';
import { PackageOrder } from './package-order';
import { PackageReceipt } from './package-receipt';
import { PhotoOpening } from './photo-opening';
import {
    type PickupSettings,
    pickupTexts,
    type PickupWords,
} from './pickup-texts';
import { dishesBesidePackage } from './related';

interface PackagePageProps {
    readonly categories: readonly Category[];
    readonly dishes: readonly Dish[];
    readonly more: readonly Package[];
    readonly offered: Package;
    readonly orderUrl: string;
    readonly settings: PickupSettings & Pick<SiteSettings, 'ordering'>;
    readonly trail: readonly TrailLink[];
}

interface OpeningProps {
    readonly drawn: readonly DrawnDishes[];
    readonly offered: Package;
    readonly toOrder: PackageToOrder;
    readonly trail: readonly TrailLink[];
}

const PHOTO =
    'relative aspect-square min-h-0 w-auto flex-[0_1_calc(100vw-2*var(--spacing-gutter))] self-start max-desktop:mb-3.5 beside:mb-0 beside:h-auto beside:w-full beside:self-center [--photo-corner:24px] desktop:size-(--photo-size) desktop:[--photo-corner:44px] upright:self-center';

const DRAWINGS_ROW =
    'group/drawings mt-3 flex gap-2 short:mt-2 short:flex-wrap short:justify-start! short:gap-x-3 short:gap-y-0.5 max-desktop:has-[>:nth-child(5)]:justify-between desktop:mt-[clamp(16px,3.6svh,36px)] desktop:flex-wrap desktop:gap-x-[clamp(14px,1.7vw,28px)] desktop:gap-y-4 narrow:flex-nowrap narrow:gap-3.5 narrow:has-[>:nth-child(5)]:justify-between narrow:has-[>:nth-child(5)]:gap-2';

const DRAWN_DISH =
    'flex w-min min-w-[76px] flex-none flex-col items-center gap-1.5 text-center text-[14px] leading-[1.15] font-bold group-has-[>:nth-child(4)]/drawings:min-w-0 short:w-auto desktop:w-auto desktop:gap-2.5 desktop:text-[17px] narrow:w-min narrow:text-[14px]';

const DRAWN_PICTURE =
    'w-[52px] short:hidden max-desktop:group-has-[>:nth-child(5)]/drawings:w-[clamp(38px,14cqi,52px)] desktop:w-[clamp(56px,min(5.6vw,10svh),88px)] narrow:w-[60px] narrow:group-has-[>:nth-child(5)]/drawings:w-[52px] [&_svg]:h-auto [&_svg]:w-full';

const PRICE =
    'mt-[calc(12px+var(--words-air,0px))] flex flex-wrap items-center gap-x-space-11-12 gap-y-1 [--price-compare:17px] [--price-size:32px] short:mt-2 short:[--price-size:26px] desktop:mt-6 desktop:mb-5.5 desktop:gap-x-3.5 desktop:[--price-compare:18px] desktop:[--price-size:60px] low:mt-[18px] low:mb-4 low:[--price-size:52px]';

function pickupSteps(
    needsChoices: boolean,
    settings: PickupSettings,
    words: PickupWords,
): Step[] {
    const { t } = words;
    const { collect, moment } = pickupTexts(settings, words);

    return [
        needsChoices
            ? {
                  drawing: DrawingName.Pizza,
                  text: t('pickup.compose'),
                  title: t('pickup.composeTitle'),
              }
            : {
                  drawing: DrawingName.Pizza,
                  text: t('pickup.order.text'),
                  title: t('pickup.order.title'),
              },
        { ...moment, drawing: DrawingName.Clock },
        { ...collect, drawing: DrawingName.Bag },
    ];
}

function PackageOpening({ drawn, offered, toOrder, trail }: OpeningProps) {
    const t = useTranslations('dish.kinds');
    const contents = useTranslations('common.package')('contents');
    const locale = useLocale();
    const { Pop, Rise, Title } = EntranceEffect;
    const [, titleBeat = 0, ...beats] = beatsOf([
        Rise,
        Title,
        ...drawn.map(() => Pop),
        Rise,
        Rise,
    ]);
    const [priceBeat, orderBeat] = beats.slice(drawn.length);
    const photo = offered.squarePhoto ?? offered.photo;
    const price = lowestPackagePrice(offered);

    return (
        <PhotoOpening
            bottom={
                <PageBar
                    aria-label={offered.name}
                    className="items-center gap-3.5 ps-space-18-22 desktop:hidden"
                >
                    {price !== null && (
                        <span className="text-22-24 font-extrabold tabular-nums">
                            {amountText(price.nowCents, { locale })}
                        </span>
                    )}
                    <PackageOrder
                        className="h-size-44-52 px-space-25-30 text-16-18"
                        isShort
                        offered={toOrder}
                    />
                </PageBar>
            }
            photo={
                <Enter
                    beat={0}
                    className={PHOTO}
                    effect={EntranceEffect.Drawing}
                >
                    <DishPhoto
                        className="size-full"
                        isFirst
                        photo={
                            photo && {
                                ...photo,
                                alternativeText:
                                    photo.alternativeText || offered.name,
                            }
                        }
                        sizes={PHOTO_SIZES.packagePage}
                    />
                </Enter>
            }
            title={offered.name}
            titleBeat={titleBeat}
            tone={PanelTone.Dark}
            trail={trail}
        >
            {drawn.length > 0 && (
                <ul aria-label={contents} className={DRAWINGS_ROW}>
                    {drawn.map(({ count, drawing, word }, place) => (
                        <Enter
                            beat={beats[place]}
                            className={DRAWN_DISH}
                            effect={Pop}
                            key={word}
                            render={<li />}
                        >
                            <span className={DRAWN_PICTURE} data-drawing="">
                                <NamedDrawing name={drawing} />
                            </span>
                            <span>
                                {t(word, { count }).replace(' ', '\u00A0')}
                            </span>
                        </Enter>
                    ))}
                </ul>
            )}
            <Enter beat={priceBeat} className={PRICE} effect={Rise}>
                <PackagePrice offered={offered} />
                <PackageSaving className="tabular-nums" offered={offered} />
            </Enter>
            <Enter
                beat={orderBeat}
                className="max-desktop:hidden"
                effect={Rise}
            >
                <PackageOrder offered={toOrder} />
            </Enter>
        </PhotoOpening>
    );
}

function DishInContents({ dish, isAvailable, pieces }: PackedDish) {
    const t = useTranslations('common');
    const locale = useLocale();
    const address = routes.dish(dish);
    const card = DishCard.parse(dish);
    const cents = lowestPrice(dish);

    return (
        <Enter
            className="grid grid-cols-[82px_minmax(0,1fr)] items-center gap-x-3.5 gap-y-1 py-4 not-first:border-t-2 not-first:border-primary-100 desktop:grid-cols-[142px_minmax(0,1fr)_auto] desktop:gap-x-7 desktop:py-5"
            effect={EntranceEffect.Row}
            render={<li />}
        >
            <Link
                aria-hidden
                className="block size-[82px] max-desktop:row-span-2 max-desktop:self-start desktop:size-[142px]"
                href={address}
                tabIndex={-1}
            >
                <DishPhoto
                    className={cn(
                        'size-full [--photo-corner:19px] desktop:[--photo-corner:28px]',
                        !isAvailable && 'opacity-45',
                    )}
                    photo={dish.photo}
                    sizes={PHOTO_SIZES.packagePageDish}
                />
            </Link>
            <div className="min-w-0">
                <h3 className="text-[21px] leading-[1.04] font-extrabold tracking-[-0.02em] text-balance desktop:text-[30px]">
                    <Link className="tap-target" href={address}>
                        <span className="text-primary-700">{pieces}×</span>{' '}
                        <span className="link-line link-line-strong">
                            {dish.name}
                        </span>
                    </Link>
                </h3>
                {dish.text !== '' && (
                    <p className="mt-2 text-[16px] leading-[1.35] desktop:text-[18px]">
                        {dish.text}
                    </p>
                )}
                <DishLabels className="mt-space-9-10" labels={dish.labels} />
                <div className="mt-space-9-10 grid gap-2 text-[16px] leading-[1.35]">
                    <DishAllergens dish={card} />
                    <DishNotices dish={card} saysSoldOut={false} />
                </div>
            </div>
            <p className="flex flex-wrap items-baseline gap-x-[5px] text-[16px] leading-tight font-semibold max-desktop:col-start-2 desktop:flex-col desktop:items-end">
                {cents !== null && (
                    <span className="text-[18px] font-extrabold desktop:text-[26px]">
                        {amountText(cents, { locale })}
                    </span>
                )}
                {cents !== null && pieces > 1 && (
                    <span>{t('price.unit.piece')}</span>
                )}
                {!isAvailable && (
                    <span className="font-bold text-primary-700 desktop:mt-1">
                        {t('dish.soldOut')}
                    </span>
                )}
            </p>
        </Enter>
    );
}

export function PackagePage({
    categories,
    dishes,
    more,
    offered,
    orderUrl,
    settings,
    trail,
}: PackagePageProps) {
    const t = useTranslations('dish');
    const common = useTranslations('common');
    const extras = useTranslations('cart')('extras');
    const locale = useLocale();
    const beside = dishesBesidePackage(offered, { categories, dishes });
    const packed = packedDishes(offered, dishes);
    const toOrder = packageToOrder(offered, dishes);
    const rest = textAfterContents(offered);

    return (
        <Panels>
            <PackageOpening
                drawn={drawnDishes(packed, categories)}
                offered={offered}
                toOrder={toOrder}
                trail={trail}
            />
            <Panel className="desktop:grid desktop:grid-cols-[minmax(0,1fr)_minmax(0,420px)] desktop:items-start desktop:gap-x-[clamp(40px,6vw,100px)] desktop:pb-24 narrow:grid-cols-[minmax(0,1fr)]">
                <header className="mb-[11px] desktop:col-span-full desktop:mb-5">
                    <RowTitle>{common('package.contents')}</RowTitle>
                    {rest !== '' && (
                        <Enter
                            className="mt-[11px] text-[17px] leading-tight font-bold desktop:mt-4 desktop:text-[22px]"
                            effect={EntranceEffect.Rise}
                            render={<p />}
                        >
                            {unbroken(rest)}
                        </Enter>
                    )}
                </header>
                <ul>
                    {packed.map((inPackage) => (
                        <DishInContents key={inPackage.id} {...inPackage} />
                    ))}
                </ul>
                <PackageReceipt offered={offered} packed={packed}>
                    <PackageOrder
                        className="mt-space-18-22 w-full"
                        offered={toOrder}
                    />
                </PackageReceipt>
            </Panel>
            <Panel tone={PanelTone.Sand}>
                <RowTitle>{t('pickup.title')}</RowTitle>
                <StepList
                    className="mb-0! desktop:mt-[calc(32px+var(--step-drawing)*0.36)]! desktop:[--step-drawing:132px]!"
                    item={
                        <Enter effect={EntranceEffect.Card} render={<li />} />
                    }
                    steps={pickupSteps(toOrder.needsChoices, settings, {
                        common,
                        locale,
                        t,
                    })}
                />
                <Enter
                    className="mt-[23px] grid grid-cols-[var(--spacing-size-28-32)_minmax(0,1fr)] gap-x-space-12-14 text-16-17 leading-[1.35] desktop:mt-12"
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    <Check className="size-size-26-28 text-primary-700" />
                    <span>
                        <strong className="mb-0.5 block text-18-20 font-bold">
                            {t('pickup.halal.title')}
                        </strong>
                        {t('pickup.halal.text')}
                    </span>
                </Enter>
            </Panel>
            {beside.length > 0 && (
                <Panel tone={PanelTone.Light}>
                    <DishRow
                        depositMode={settings.ordering.depositMode}
                        dishes={beside.map((dish) => ShownDish.parse(dish))}
                        link={{ title: common('allDishes'), url: orderUrl }}
                        listName={ListName.RelatedProducts}
                        title={extras}
                    />
                </Panel>
            )}
            {more.length > 0 && (
                <Panel
                    tone={beside.length > 0 ? PanelTone.Sand : PanelTone.Light}
                >
                    <PackageRow
                        dishes={dishes}
                        link={{
                            title: common('allPackages'),
                            url: routes.packages,
                        }}
                        packages={more}
                        title={t('morePackages')}
                    />
                </Panel>
            )}
        </Panels>
    );
}
