import { amountText } from '@minomarkt/shared/amounts';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import { directionOfText } from '@minomarkt/shared/isolated';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import { DishUnit } from '@minomarkt/shared/values/catalogue';
import { Direction, directionOf } from '@minomarkt/shared/values/locale';
import { useLocale, useTranslations } from 'next-intl';

import { EmptyPlate } from '~/components/drawings/empty-plate';
import { PlainLink } from '~/components/page/plain-link';
import { Photo } from '~/components/photo/photo';
import { extraAmountText } from '~/lib/extra-amount';
import { routes } from '~/lib/routes';
import { cn } from '~/lib/utils';

import {
    isPackage,
    type OrderedCopies,
    type OrderedDish,
    orderEntries,
} from './order-contents';

const PHOTO_SIZES = '(max-width: 50em) 56px, 128px';
const PHOTO_SIZES_IN_PACKAGE = '(max-width: 50em) 44px, 76px';

const TITLE =
    '-mb-[0.1em] line-clamp-2 w-fit max-w-full pb-[0.1em] leading-[1.05] font-extrabold tracking-[-0.02em] wrap-break-word has-focus-visible:overflow-visible rtl:-mb-[0.16em] rtl:pb-[0.16em]';
const AMOUNT =
    'col-start-3 row-start-1 leading-[1.1] font-extrabold tracking-[-0.02em] tabular-nums';
const UNIT =
    'mt-2 text-[15px] leading-[1.35] desktop:text-[17px] desktop:leading-[1.45]';

function DishPhoto({
    isInPackage,
    photo,
}: {
    readonly isInPackage: boolean;
    readonly photo: OrderedDish['line']['photo'];
}) {
    return (
        <div
            className={cn(
                'relative row-span-full grid place-items-center overflow-clip bg-primary-100 desktop:row-span-1',
                isInPackage
                    ? 'size-11 rounded-md desktop:size-19 desktop:rounded-[18px]'
                    : 'size-14 rounded-[14px] desktop:size-32 desktop:rounded-[26px]',
            )}
        >
            {photo === null ? (
                <EmptyPlate className="h-auto w-3/4" />
            ) : (
                <Photo
                    boxShape={1}
                    photo={{ ...photo, alternativeText: '' }}
                    sizes={isInPackage ? PHOTO_SIZES_IN_PACKAGE : PHOTO_SIZES}
                />
            )}
        </div>
    );
}

export function DishChoices({
    choices,
    className,
}: {
    readonly choices: OrderedDish['line']['choices'];
    readonly className?: string;
}) {
    const locale = useLocale();
    const comma = directionOf(locale) === Direction.RightToLeft ? '،' : ',';

    return choices.length === 0 ? null : (
        <ul
            className={cn(
                'mt-2 w-fit max-w-full rounded-[14px] bg-primary-100 px-2.75 py-2 text-[14px] leading-[1.4] wrap-break-word desktop:mt-2.5 desktop:rounded-[18px] desktop:px-4 desktop:py-2.5 desktop:text-[17px]',
                className,
            )}
        >
            {choices.map((choice, place) => (
                <li
                    className="me-1 inline-block max-w-full last:me-0"
                    key={`${choice.groupTitle} ${choice.label}`}
                >
                    <bdi dir={directionOfText(choiceText(choice))}>
                        {choiceText(choice)}
                    </bdi>
                    {choice.priceCents > 0 && (
                        <>
                            {' '}
                            <strong className="font-bold whitespace-nowrap">
                                {extraAmountText(choice.priceCents, locale)}
                            </strong>
                        </>
                    )}
                    {place < choices.length - 1 && comma}
                </li>
            ))}
        </ul>
    );
}

function DishRow({
    dish: { line, pieces, totalCents },
    isInPackage = false,
    isLastOfPackage = false,
}: {
    readonly dish: OrderedDish;
    readonly isInPackage?: boolean;
    readonly isLastOfPackage?: boolean;
}) {
    const Title = isInPackage ? 'h4' : 'h3';
    const { address, choices, localAddress, name, photo, pieceCents, unit } =
        line;
    const locale = useLocale();
    const t = useTranslations('common.price.unit');
    return (
        <li
            className={cn(
                'grid items-start gap-x-space-11-12 max-desktop:grid-rows-[repeat(3,auto)_1fr] desktop:items-center',
                isInPackage
                    ? 'grid-cols-[44px_minmax(0,1fr)_auto] pt-1.5 desktop:grid-cols-[76px_minmax(0,1fr)_auto] desktop:gap-x-5 desktop:pt-2'
                    : 'grid-cols-[56px_minmax(0,1fr)_auto] py-4 desktop:grid-cols-[128px_minmax(0,1fr)_auto] desktop:gap-x-7 desktop:py-6',
                isInPackage &&
                    (isLastOfPackage
                        ? 'pb-4 desktop:pb-6'
                        : 'pb-1.5 desktop:pb-2'),
                (!isInPackage || isLastOfPackage) &&
                    'border-b-2 border-primary-200',
                isInPackage
                    ? 'group-last/entry:last:border-b-0 group-last/entry:last:pb-0'
                    : 'last:border-b-0 last:pb-0',
            )}
        >
            <DishPhoto isInPackage={isInPackage} photo={photo} />
            <div className="max-desktop:contents max-desktop:*:col-span-2 max-desktop:*:col-start-2 max-desktop:*:first:col-span-1">
                <Title
                    className={cn(
                        TITLE,
                        isInPackage
                            ? 'text-[16px] desktop:text-[21px]'
                            : 'text-[19px] desktop:text-[28px]',
                    )}
                >
                    {pieces}×{' '}
                    {address === null ? (
                        <bdi dir={directionOfText(name)}>{name}</bdi>
                    ) : (
                        <PlainLink
                            className="tap-target"
                            href={routes.dish({ address, localAddress })}
                        >
                            <bdi
                                className="link-line link-line-strong"
                                dir={directionOfText(name)}
                            >
                                {name}
                            </bdi>
                        </PlainLink>
                    )}
                </Title>
                {!isInPackage && (
                    <p className={UNIT}>
                        {amountText(pieceCents, { locale })} {t(unit)}
                    </p>
                )}
                <DishChoices choices={choices} />
            </div>
            <span
                className={cn(
                    AMOUNT,
                    isInPackage
                        ? 'text-[16px] desktop:text-[20px]'
                        : 'text-16-18 desktop:text-[24px]',
                )}
            >
                {amountText(totalCents, { locale })}
            </span>
        </li>
    );
}

function PackageRows({ ordered }: { readonly ordered: OrderedCopies }) {
    const { copies, dishes, name, savingCents, totalCents } = ordered;
    const locale = useLocale();
    const t = useTranslations('common');
    return (
        <>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-space-11-12 pt-4 pb-2 desktop:items-center desktop:gap-x-7 desktop:pt-6 desktop:pb-2.5">
                <div>
                    <h3
                        className={cn(TITLE, 'text-[19px] desktop:text-[28px]')}
                    >
                        {copies}× <bdi dir={directionOfText(name)}>{name}</bdi>
                    </h3>
                    <p className={UNIT}>
                        {amountText(totalCents / copies, { locale })}{' '}
                        {t(`price.unit.${DishUnit.Piece}`)}
                    </p>
                    {savingCents > 0 && (
                        <p className="mt-space-9-10 w-fit rounded-pill bg-primary-200 px-space-14-16 py-2 text-15-16 leading-[1.2] font-bold">
                            {t('package.saving', {
                                amount: amountText(savingCents, { locale }),
                            })}
                        </p>
                    )}
                </div>
                <span
                    className={cn(
                        AMOUNT,
                        'col-start-2 text-16-18 desktop:text-[24px]',
                    )}
                >
                    {amountText(totalCents, { locale })}
                </span>
            </div>
            <ul>
                {dishes.map((dish, place) => (
                    <DishRow
                        dish={dish}
                        isInPackage
                        isLastOfPackage={place === dishes.length - 1}
                        key={dish.line.id}
                    />
                ))}
            </ul>
        </>
    );
}

export function OrderLines({
    view,
}: {
    readonly view: Pick<OrderView, 'amounts' | 'lines'>;
}) {
    return (
        <ul>
            {orderEntries(view).map((entry) =>
                isPackage(entry) ? (
                    <li className="group/entry" key={entry.key}>
                        <PackageRows ordered={entry} />
                    </li>
                ) : (
                    <DishRow dish={entry} key={entry.line.id} />
                ),
            )}
        </ul>
    );
}
