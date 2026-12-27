import { amountText } from '@minomarkt/shared/amounts';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import type { OrderView } from '@minomarkt/shared/shapes/order';

import { EmptyPlate } from '~/components/drawings/empty-plate';
import { PlainLink } from '~/components/page/plain-link';
import { Photo } from '~/components/photo/photo';
import { routes } from '~/lib/routes';
import { cn } from '~/lib/utils';

import {
    isPackage,
    type OrderedCopies,
    type OrderedDish,
    orderEntries,
} from './order-contents';

const KILO_IN_NAME = 'per kilo';
const PHOTO_SIZES = '(max-width: 50em) 56px, 128px';
const PHOTO_SIZES_IN_PACKAGE = '(max-width: 50em) 44px, 76px';

const TITLE =
    '-mb-[0.1em] line-clamp-2 w-fit max-w-full pb-[0.1em] leading-[1.05] font-extrabold tracking-[-0.02em] wrap-break-word';
const AMOUNT =
    'col-start-3 row-start-1 leading-[1.1] font-extrabold tracking-[-0.02em] tabular-nums';
const UNIT =
    'mt-2 text-[15px] leading-[1.35] desktop:text-[17px] desktop:leading-[1.45]';

export function unitOf(name: string): string {
    return name.toLowerCase().includes(KILO_IN_NAME) ? 'per kilo' : 'per stuk';
}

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
    return choices.length === 0 ? null : (
        <ul
            className={cn(
                'mt-2 w-fit max-w-full rounded-[14px] bg-primary-100 px-2.75 py-2 text-[14px] leading-[1.4] wrap-break-word desktop:mt-2.5 desktop:rounded-[18px] desktop:px-4 desktop:py-2.5 desktop:text-[17px]',
                className,
            )}
        >
            {choices.map((choice, place) => (
                <li
                    className="mr-1 inline-block max-w-full last:mr-0"
                    key={`${choice.groupTitle} ${choice.label}`}
                >
                    {choiceText(choice)}
                    {choice.priceCents > 0 && (
                        <>
                            {' '}
                            <strong className="font-bold whitespace-nowrap">
                                +{amountText(choice.priceCents)}
                            </strong>
                        </>
                    )}
                    {place < choices.length - 1 && ','}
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
    const { address, choices, name, photo, pieceCents } = line;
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
                        name
                    ) : (
                        <PlainLink
                            className="tap-target"
                            href={routes.dish(address)}
                        >
                            <span className="link-line link-line-strong">
                                {name}
                            </span>
                        </PlainLink>
                    )}
                </Title>
                {!isInPackage && (
                    <p className={UNIT}>
                        {amountText(pieceCents)} {unitOf(name)}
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
                {amountText(totalCents)}
            </span>
        </li>
    );
}

function PackageRows({ ordered }: { readonly ordered: OrderedCopies }) {
    const { copies, dishes, name, savingCents, totalCents } = ordered;
    return (
        <>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-space-11-12 pt-4 pb-2 desktop:items-center desktop:gap-x-7 desktop:pt-6 desktop:pb-2.5">
                <div>
                    <h3
                        className={cn(TITLE, 'text-[19px] desktop:text-[28px]')}
                    >
                        {copies}× {name}
                    </h3>
                    <p className={UNIT}>
                        {amountText(totalCents / copies)} per stuk
                    </p>
                    {savingCents > 0 && (
                        <p className="mt-space-9-10 w-fit rounded-pill bg-primary-200 px-space-14-16 py-2 text-15-16 leading-[1.2] font-bold">
                            Je bespaart {amountText(savingCents)}
                        </p>
                    )}
                </div>
                <span
                    className={cn(
                        AMOUNT,
                        'col-start-2 text-16-18 desktop:text-[24px]',
                    )}
                >
                    {amountText(totalCents)}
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
