import { amountText } from '@minomarkt/shared/amounts';
import type { Account } from '@minomarkt/shared/shapes/account';
import type { PointsForSite } from '@minomarkt/shared/shapes/site-settings';
import type { Locale } from '@minomarkt/shared/values/locale';
import { ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import {
    DrawingShadow,
    NamedDrawing,
} from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { PointsPizza } from '~/components/drawings/points-pizza';
import { CountUp } from '~/components/motion/count-up';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { wholeEmailWord } from '~/components/page/title-measure';
import type { AccountTexts } from '~/features/account/account-texts';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { pointsGoal, worthCents } from '~/features/account/points/goal';
import { Link } from '~/lib/i18n/navigation';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

const TILE =
    'group/tile relative flex gap-space-14-16 overflow-clip rounded-[24px] desktop:items-end desktop:rounded-[32px]';

const SMALL_TILE =
    'min-h-19 items-center bg-white px-4 py-3.5 desktop:col-span-4 desktop:min-h-50 desktop:px-8 desktop:py-7';

const LARGE_TILE =
    'min-h-[228px] items-end p-5 desktop:min-h-[360px] desktop:px-10 desktop:py-9';

const SMALL_TITLE =
    'text-[20px] leading-[1.05] tracking-[-0.02em] max-[349px]:text-[18px] desktop:text-[28px] narrow:text-[24px] [@media(min-width:801px)_and_(max-width:900px)]:text-[20px]!';

const LARGE_TITLE =
    'text-[34px] leading-[0.95] tracking-[-0.03em] desktop:text-[clamp(40px,3.9vw,56px)] [&_svg]:size-[0.62em] [&_svg]:align-baseline';

const SMALL_DRAWING =
    'h-11 flex-[0_0_58px] desktop:absolute desktop:top-7 desktop:end-7 desktop:h-22 narrow:top-5 narrow:end-5 narrow:h-16 [&_svg]:mx-auto [&_svg]:h-full [&_svg]:w-auto max-desktop:[&_svg]:max-w-full';

const POINTS_DRAWING =
    'absolute top-[78px] -end-[88px] w-[250px] max-[380px]:top-0 max-[380px]:-end-14 max-[380px]:w-[138px] desktop:top-1/2 desktop:-end-[90px] desktop:w-[430px] desktop:-translate-y-1/2 narrow:top-[28%] narrow:w-[250px] [@media(min-width:801px)_and_(max-width:900px)]:-end-19! [@media(min-width:801px)_and_(max-width:900px)]:w-[210px]!';

const SAVED_DRAWING =
    'absolute top-1.5 -end-4 w-[122px] -rotate-13 desktop:top-1 desktop:-end-[30px] desktop:w-[264px] narrow:w-[210px] [&_svg]:h-auto [&_svg]:w-full';

interface TileProps {
    readonly bodyClass?: string;
    readonly children: ReactNode;
    readonly className?: string;
    readonly counts?: boolean;
    readonly isLarge?: boolean;
    readonly section: AccountSection;
    readonly text: string | null;
    readonly title: string;
}

function TileTitle({
    counts,
    isLarge,
    title,
}: {
    readonly counts: boolean;
    readonly isLarge: boolean;
    readonly title: string;
}) {
    const words = title.split(' ');
    const start = words.slice(0, -1).join(' ');

    return (
        <strong
            className={cn(
                'block font-extrabold',
                isLarge ? LARGE_TITLE : SMALL_TITLE,
            )}
        >
            {start !== '' && (
                <>{counts ? <CountUp>{start}</CountUp> : start} </>
            )}
            <span className="whitespace-nowrap">
                {words.at(-1)}
                <ArrowRight className="ms-[0.3em] inline size-[0.95em] align-[-0.08em] transition-[translate] duration-450 ease-soft motion-safe:group-hover/tile:translate-x-[0.25em] rtl:-scale-x-100 motion-safe:rtl:group-hover/tile:-translate-x-[0.25em]" />
            </span>
        </strong>
    );
}

function Tile({
    bodyClass,
    children,
    className,
    counts = false,
    isLarge = false,
    section,
    text,
    title,
}: TileProps) {
    return (
        <Enter
            className={cn(TILE, isLarge ? LARGE_TILE : SMALL_TILE, className)}
            data-drawing-area=""
            effect={EntranceEffect.Card}
            render={<Link href={accountAddress(section)} />}
        >
            {children}
            <span
                className={cn(
                    'relative min-w-0',
                    !isLarge && 'desktop:mt-26 desktop:self-start narrow:mt-18',
                    bodyClass,
                )}
            >
                <TileTitle counts={counts} isLarge={isLarge} title={title} />
                {text !== null && (
                    <span
                        className={cn(
                            'mt-1 block desktop:mt-2',
                            isLarge
                                ? 'text-16-18'
                                : 'text-[16px] desktop:text-[18px]',
                        )}
                    >
                        {unbroken(wholeEmailWord(text))}
                    </span>
                )}
            </span>
        </Enter>
    );
}

export function pointsTileText(
    t: AccountTexts,
    balance: number,
    settings: PointsForSite,
    locale: Locale,
): string | null {
    const { missing, rewardCents } = pointsGoal(balance, settings);
    if (missing > 0 && rewardCents > 0) {
        return t('overview.tiles.pointsToGo', {
            count: missing,
            reward: amountText(rewardCents, { locale }),
        });
    }
    const worth = worthCents(balance, settings);
    return worth > 0
        ? t('overview.tiles.pointsWorth', {
              worth: amountText(worth, { locale }),
          })
        : null;
}

interface TilesProps {
    readonly addresses: number | null;
    readonly points: Account['points'];
    readonly pointsSettings: PointsForSite;
    readonly savedDishes: number | null;
}

export function Tiles({
    addresses,
    points,
    pointsSettings,
    savedDishes,
}: TilesProps) {
    const locale = useLocale();
    const t = useTranslations('account');

    return (
        <div className="grid gap-[11px] desktop:grid-cols-12 desktop:gap-5">
            {points && (
                <Tile
                    bodyClass="max-w-[154px] desktop:max-w-[330px] narrow:max-w-none"
                    className="bg-primary-700 text-white desktop:col-span-7 narrow:col-span-6"
                    counts
                    isLarge
                    section={AccountSection.Points}
                    text={pointsTileText(
                        t,
                        points.balance,
                        pointsSettings,
                        locale,
                    )}
                    title={t('overview.tiles.points', {
                        count: points.balance,
                    })}
                >
                    <span aria-hidden className={POINTS_DRAWING}>
                        <PointsPizza
                            slices={
                                pointsGoal(points.balance, pointsSettings)
                                    .slices
                            }
                        />
                    </span>
                </Tile>
            )}
            <Tile
                className={cn(
                    'bg-primary-300',
                    points
                        ? 'desktop:col-span-5 narrow:col-span-6'
                        : 'desktop:col-span-full',
                )}
                isLarge
                section={AccountSection.Saved}
                text={
                    savedDishes === null
                        ? null
                        : t('overview.tiles.saved', { count: savedDishes })
                }
                title={t('frame.titles.saved')}
            >
                <NamedDrawing
                    className={SAVED_DRAWING}
                    name={DrawingName.HeartPizza}
                />
            </Tile>
            <Tile
                section={AccountSection.Addresses}
                text={
                    addresses === null
                        ? null
                        : t('overview.tiles.addresses', { count: addresses })
                }
                title={t('frame.tabs.addresses')}
            >
                <NamedDrawing
                    className={SMALL_DRAWING}
                    name={DrawingName.House}
                    shadow={DrawingShadow.Small}
                />
            </Tile>
            <Tile
                section={AccountSection.Preferences}
                text={t('overview.tiles.preferences')}
                title={t('frame.tabs.preferences')}
            >
                <NamedDrawing
                    className={SMALL_DRAWING}
                    name={DrawingName.Plate}
                    shadow={DrawingShadow.Small}
                />
            </Tile>
            <Tile
                section={AccountSection.Details}
                text={t('overview.tiles.details')}
                title={t('frame.tabs.details')}
            >
                <NamedDrawing
                    className={SMALL_DRAWING}
                    name={DrawingName.Card}
                    shadow={DrawingShadow.Small}
                />
            </Tile>
        </div>
    );
}
