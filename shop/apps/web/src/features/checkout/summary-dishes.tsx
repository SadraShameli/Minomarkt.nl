import { amountText } from '@minomarkt/shared/amounts';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import type { CartLine, CartPackage } from '@minomarkt/shared/shapes/cart';
import type { OrderedChoices } from '@minomarkt/shared/shapes/choices';

import { DrawingName, DRAWINGS } from '~/components/drawings';
import { Photo } from '~/components/photo/photo';
import { Badge } from '~/components/ui/badge';
import { unitOf } from '~/features/order';
import { cn } from '~/lib/utils';

const PHOTO_SIZES = '(max-width: 50em) 48px, 56px';
const NAME = 'text-18 font-bold wrap-break-word max-[349px]:text-[14px]';
const TOTAL = 'text-right text-18 font-bold tabular-nums';

const { Picture: EmptyPlate } = DRAWINGS[DrawingName.EmptyPlate];

export interface SummaryDish extends Pick<
    CartLine,
    | 'id'
    | 'name'
    | 'photo'
    | 'pieceCents'
    | 'pieces'
    | 'position'
    | 'totalCents'
> {
    readonly choices: OrderedChoices;
}

export interface SummaryPackage extends Pick<
    CartPackage,
    'key' | 'name' | 'pieces' | 'position' | 'savingCents' | 'totalCents'
> {
    readonly lines: readonly SummaryDish[];
}

function Choices({ choices }: Pick<SummaryDish, 'choices'>) {
    return choices.length === 0 ? null : (
        <ul className="col-span-2 col-start-2 mt-2 w-fit max-w-full rounded-[14px] bg-primary-900 px-2.75 py-2 text-[14px] leading-[1.4] wrap-break-word desktop:mt-2.5 desktop:rounded-[18px] desktop:px-4 desktop:py-2.5 desktop:text-[17px]">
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

function Dish({
    className,
    isInPackage = false,
    line: { choices, name, photo, pieceCents, pieces, totalCents },
}: {
    readonly className?: string;
    readonly isInPackage?: boolean;
    readonly line: SummaryDish;
}) {
    return (
        <li
            className={cn(
                'grid grid-cols-[var(--spacing-size-56)_minmax(0,1fr)_auto] grid-rows-[repeat(3,auto)_1fr] gap-x-space-14 text-16 leading-[1.35]',
                className,
            )}
        >
            <div className="relative row-span-full grid size-size-56 place-items-center overflow-clip rounded-corner-14 bg-primary-100">
                {photo === null ? (
                    <EmptyPlate className="h-auto w-3/4" />
                ) : (
                    <Photo
                        boxShape={1}
                        photo={{ ...photo, alternativeText: '' }}
                        sizes={PHOTO_SIZES}
                    />
                )}
            </div>
            <strong className={NAME}>
                {pieces}× {name}
            </strong>
            <span className={TOTAL}>{amountText(totalCents)}</span>
            {!isInPackage && (
                <p className="col-span-2 col-start-2 mt-0.5">
                    {amountText(pieceCents)} {unitOf(name)}
                </p>
            )}
            <Choices choices={choices} />
        </li>
    );
}

function Package({
    ordered: { lines, name, pieces, savingCents, totalCents },
}: {
    readonly ordered: SummaryPackage;
}) {
    return (
        <li
            className="grid gap-space-16 border-t-2 border-current/22 pt-space-16 first:border-t-0 first:pt-0"
            data-slot="package"
        >
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-space-14 gap-y-1.5">
                <strong className={NAME}>
                    {pieces}× {name}
                </strong>
                <span className={TOTAL}>{amountText(totalCents)}</span>
                {savingCents > 0 && (
                    <Badge className="bg-primary-200 px-space-14 py-1 text-16 leading-[1.3] font-bold">
                        Je bespaart {amountText(savingCents)}
                    </Badge>
                )}
            </div>
            <ul className="grid gap-space-16">
                {lines.map((line) => (
                    <Dish isInPackage key={line.id} line={line} />
                ))}
            </ul>
        </li>
    );
}

export function SummaryDishes({
    cart: { lines, packages },
}: {
    readonly cart: {
        readonly lines: readonly SummaryDish[];
        readonly packages: readonly SummaryPackage[];
    };
}) {
    return (
        <ul className="grid gap-space-16 pt-space-10 pb-2 min-[1001px]:max-h-[clamp(280px,calc(100svh-560px),560px)] min-[1001px]:overflow-x-hidden min-[1001px]:overflow-y-auto min-[1001px]:[scrollbar-color:currentcolor_transparent] min-[1001px]:[scrollbar-width:thin]">
            {[...lines, ...packages]
                .toSorted((one, other) => one.position - other.position)
                .map((entry) =>
                    'lines' in entry ? (
                        <Package key={entry.key} ordered={entry} />
                    ) : (
                        <Dish
                            className="[[data-slot=package]+&]:border-t-2 [[data-slot=package]+&]:border-current/22 [[data-slot=package]+&]:pt-space-16"
                            key={entry.id}
                            line={entry}
                        />
                    ),
                )}
        </ul>
    );
}
