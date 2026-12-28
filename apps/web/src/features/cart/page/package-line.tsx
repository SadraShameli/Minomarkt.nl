'use client';

import { amountText } from '@minomarkt/shared/amounts';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CartLine, CartPackage } from '@minomarkt/shared/shapes/cart';
import { useLocale, useTranslations } from 'next-intl';

import { Waiting, WaitingPart } from '~/components/page/waiting';
import { Badge } from '~/components/ui/badge';
import { useCart } from '~/features/cart/cart-provider';
import { openWindow, WindowKind } from '~/features/dish';
import { cartPackageItem } from '~/features/measuring';
import { DishPhoto } from '~/features/menu';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';

import { LineTotal } from './dish-line';
import { ChangeButton, isOffered, LineChoices, Warnings } from './line-choices';
import { LineControls } from './line-controls';

const PHOTO_SIZES = '(max-width: 50em) 56px, 76px';

const HEADER =
    'grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 px-3.5 pt-4 pb-2 desktop:gap-x-6 desktop:pt-6.5 desktop:pe-7 desktop:pb-2.5 desktop:ps-5 [@media(min-width:801px)_and_(max-width:1000px),(min-width:1241px)]:grid-cols-[minmax(0,1fr)_auto_var(--spacing-size-80-92)] [@media(min-width:801px)_and_(max-width:1000px),(min-width:1241px)]:items-center';

const HEADER_WORDS =
    'contents [@media(min-width:801px)_and_(max-width:1000px),(min-width:1241px)]:block';

const HEADER_TOTAL =
    'col-start-2 row-start-1 min-w-[4.4em] self-baseline text-end text-[17px] leading-[1.1] font-extrabold whitespace-nowrap tabular-nums desktop:text-[21px] [@media(min-width:801px)_and_(max-width:1000px),(min-width:1241px)]:col-auto [@media(min-width:801px)_and_(max-width:1000px),(min-width:1241px)]:row-auto [@media(min-width:801px)_and_(max-width:1000px),(min-width:1241px)]:self-center';

const CONTROLS =
    'col-span-full mt-space-9-10 [@media(min-width:801px)_and_(max-width:1000px),(min-width:1241px)]:col-auto [@media(min-width:801px)_and_(max-width:1000px),(min-width:1241px)]:mt-0';

const DISH =
    'relative grid grid-cols-[var(--photo)_minmax(0,1fr)_auto] gap-x-3 px-3.5 py-2 [--photo:48px] max-[359px]:[--photo:44px] desktop:gap-x-6 desktop:py-2.5 desktop:pe-7 desktop:ps-5 desktop:[--photo:76px] [@media(min-width:801px)_and_(max-width:1000px),(min-width:1241px)]:items-center';

const DISH_WORDS =
    'contents *:col-span-2 *:col-start-2 *:first:col-span-1 [@media(min-width:801px)_and_(max-width:1000px),(min-width:1241px)]:block';

const DISH_LINK =
    'outline-none after:absolute after:inset-0 after:rounded-corner-19-22 focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-primary-700';

function DishInPackage({
    isWaiting,
    line,
}: {
    readonly isWaiting: boolean;
    readonly line: CartLine;
}) {
    const t = useTranslations('cart.line');
    const { name, photo, pieces, problems, totalCents } = line;
    const isGone = problems.some(({ code }) => code === ProblemCode.DishGone);
    const words = (
        <>
            <span aria-hidden>
                <Waiting isWaiting={isWaiting} render={<span />}>
                    <WaitingPart>{pieces}×</WaitingPart>
                </Waiting>{' '}
            </span>
            <span className="sr-only">{t('pieces', { pieces })} </span>
            <span className={isGone ? undefined : 'link-line link-line-strong'}>
                {unbroken(name)}
            </span>
        </>
    );

    return (
        <li className={DISH}>
            <DishPhoto
                className="row-span-4 size-(--photo) rounded-[12px] desktop:rounded-[18px] [@media(min-width:801px)_and_(max-width:1000px),(min-width:1241px)]:row-span-1"
                photo={photo && { ...photo, alternativeText: '' }}
                sizes={PHOTO_SIZES}
            />
            <div className={DISH_WORDS}>
                <h3 className="self-baseline text-[16px] leading-[1.1] font-extrabold tracking-[-0.02em] desktop:text-[20px]">
                    {isGone ? (
                        words
                    ) : (
                        <Link className={DISH_LINK} href={routes.dish(line)}>
                            {words}
                        </Link>
                    )}
                </h3>
                <LineChoices line={line} />
            </div>
            <LineTotal
                cents={totalCents}
                className="col-start-3 row-start-1 min-w-[4.4em] self-baseline text-end text-[17px] leading-[1.1] font-extrabold whitespace-nowrap tabular-nums desktop:text-[21px] [@media(min-width:801px)_and_(max-width:1000px),(min-width:1241px)]:self-center"
                isWaiting={isWaiting}
            />
        </li>
    );
}

export function PackageLine({
    onRemove,
    ordered,
}: {
    readonly onRemove: () => void;
    readonly ordered: CartPackage;
}) {
    const t = useTranslations('cart.line');
    const common = useTranslations('common');
    const locale = useLocale();
    const { busyIds, cartClient, waitsForGoods } = useCart();
    const {
        address,
        hasChoices,
        key,
        lines,
        name,
        pieces,
        problems,
        savingCents,
        totalCents,
    } = ordered;
    const isWaiting = waitsForGoods && busyIds.includes(key);
    const canChange =
        hasChoices && problems.length === 0 && lines.every(isOffered);

    return (
        <>
            <div className={HEADER}>
                <div className={HEADER_WORDS}>
                    <h2 className="self-baseline text-[20px] leading-[1.1] font-extrabold tracking-[-0.02em] desktop:text-[26px]">
                        {unbroken(name)}
                    </h2>
                    <p className="col-span-full mt-2 flex flex-wrap items-center gap-x-space-11-12 gap-y-1.5 text-[15px] desktop:text-[17px]">
                        <span>
                            {amountText(cartPackageItem(ordered).priceCents, {
                                locale,
                            })}{' '}
                            {common('price.unit.piece')}
                        </span>
                        {savingCents > 0 && (
                            <Badge className="h-[max(var(--spacing-size-28-32),1.45em)] gap-[0.3em] bg-primary-200 px-2.75 text-15-16 leading-none font-bold whitespace-nowrap desktop:px-3.5">
                                <span>
                                    {t.rich('saving', {
                                        amount: amountText(savingCents, {
                                            locale,
                                        }),
                                        sum: (words) => (
                                            <Waiting
                                                isWaiting={isWaiting}
                                                render={<span />}
                                            >
                                                <WaitingPart>
                                                    {words}
                                                </WaitingPart>
                                            </Waiting>
                                        ),
                                    })}
                                </span>
                            </Badge>
                        )}
                    </p>
                    {canChange && (
                        <ChangeButton
                            className="col-span-full"
                            name={name}
                            onOpen={(opener) => {
                                void openWindow({
                                    address,
                                    change: ordered,
                                    kind: WindowKind.Package,
                                    opener,
                                });
                            }}
                        />
                    )}
                    <Warnings className="col-span-full" problems={problems} />
                </div>
                <LineControls
                    className={CONTROLS}
                    id={key}
                    name={name}
                    onPieces={(wanted) => {
                        void cartClient.wantPackage(key, wanted);
                    }}
                    onRemove={onRemove}
                    pieces={pieces}
                    removeText={t('removePackage', { name })}
                />
                <LineTotal
                    cents={totalCents}
                    className={HEADER_TOTAL}
                    isWaiting={isWaiting}
                />
            </div>
            <ul className="pb-2 desktop:pb-3.5">
                {lines.map((line) => (
                    <DishInPackage
                        isWaiting={isWaiting}
                        key={line.itemId}
                        line={line}
                    />
                ))}
            </ul>
        </>
    );
}
