'use client';

import { amountText } from '@minomarkt/shared/amounts';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CartLine } from '@minomarkt/shared/shapes/cart';

import { GlidingNumber, Waiting, WaitingPart } from '~/components/page/waiting';
import { useCart } from '~/features/cart/cart-provider';
import { openWindow, WindowKind } from '~/features/dish';
import { DishPhoto, SaveDish } from '~/features/menu';
import { unitOf } from '~/features/order';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';

import { LineChoices } from './line-choices';
import { LineControls } from './line-controls';

const PHOTO_SIZES =
    '(max-width: 359px) 52px, (max-width: 50em) 72px, (max-width: 73.75em) 104px, 124px';

const LAYOUT =
    'relative grid grid-cols-[var(--photo)_minmax(0,1fr)_auto] gap-x-3 p-3.5 [--photo:72px] max-[359px]:[--photo:52px] desktop:gap-x-6 desktop:py-5 desktop:pr-7 desktop:pl-5 desktop:[--photo:104px] min-[1001px]:max-[1180px]:gap-x-4 min-[1001px]:max-[1180px]:p-5 min-[1001px]:max-[1180px]:[--photo:88px] min-[1181px]:grid-cols-[var(--photo)_minmax(0,1fr)_auto_92px] min-[1181px]:items-center min-[1181px]:[--photo:124px]';

const WORDS =
    'max-[1180px]:contents max-[1180px]:*:col-span-2 max-[1180px]:*:col-start-2';

export function LineTotal({
    cents,
    className,
    isWaiting,
}: {
    readonly cents: number;
    readonly className?: string;
    readonly isWaiting: boolean;
}) {
    return (
        <p className={className}>
            <Waiting isWaiting={isWaiting} render={<span />}>
                <WaitingPart>
                    <GlidingNumber>{amountText(cents)}</GlidingNumber>
                </WaitingPart>
            </Waiting>
        </p>
    );
}

function DishName({
    line: { address, name, problems },
}: {
    readonly line: CartLine;
}) {
    const isGone = problems.some(({ code }) => code === ProblemCode.DishGone);

    return (
        <h2 className="self-baseline text-[18px] leading-[1.1] font-extrabold tracking-[-0.02em] wrap-break-word max-[1180px]:col-span-1! max-[419px]:col-span-2! max-[359px]:text-[16px] desktop:text-[24px] min-[1001px]:max-[1180px]:text-[21px]">
            {isGone ? (
                unbroken(name)
            ) : (
                <Link
                    className="after:absolute after:inset-y-0 after:left-0 after:w-[calc(var(--photo)+20px)]"
                    href={routes.dish(address)}
                >
                    <span className="link-line link-line-strong">
                        {unbroken(name)}
                    </span>
                </Link>
            )}
        </h2>
    );
}

export function DishLine({
    isFirst,
    line,
    onRemove,
}: {
    readonly isFirst: boolean;
    readonly line: CartLine;
    readonly onRemove: () => void;
}) {
    const { busyIds, store, wishedPieces } = useCart();
    const { googleId, id, name, photo, pieceCents, wasPieceCents } = line;
    const pieces = wishedPieces.get(id) ?? line.pieces;

    return (
        <div className={LAYOUT}>
            <div className="relative row-span-6 self-start [--wishlist-gap:6px] [--wishlist-size:36px] min-[1181px]:row-span-1">
                <DishPhoto
                    className="size-(--photo) rounded-[17px] desktop:rounded-[24px]"
                    isFirst={isFirst}
                    photo={photo && { ...photo, alternativeText: '' }}
                    sizes={PHOTO_SIZES}
                />
                <SaveDish
                    dish={{
                        googleId,
                        id: line.dishId,
                        name,
                        offer: null,
                        photo,
                        priceCents: pieceCents,
                    }}
                />
            </div>
            <div className={WORDS}>
                <DishName line={line} />
                <p className="mt-1.5 text-[15px] max-[419px]:col-span-1! desktop:text-[17px]">
                    {wasPieceCents !== null && (
                        <>
                            <del>{amountText(wasPieceCents)}</del>{' '}
                        </>
                    )}
                    {amountText(pieceCents)} {unitOf(name)}
                </p>
                <LineChoices
                    line={line}
                    onOpen={(opener) => {
                        void openWindow({
                            address: line.address,
                            change: { ...line, pieces },
                            kind: WindowKind.Dish,
                            opener,
                        });
                    }}
                />
            </div>
            <LineControls
                className="col-span-2 col-start-2 mt-space-9-10 min-[1181px]:col-auto min-[1181px]:mt-0 min-[1181px]:min-h-(--photo) min-[1181px]:self-start"
                id={id}
                name={name}
                onPieces={(wanted) => {
                    void store.wantLine(id, wanted);
                }}
                onRemove={onRemove}
                pieces={pieces}
                removeText={`Verwijder ${name}`}
            />
            <LineTotal
                cents={line.totalCents}
                className="col-start-3 row-start-1 min-w-[4.4em] self-baseline text-right text-[17px] leading-[1.1] font-extrabold whitespace-nowrap tabular-nums max-[419px]:row-start-2 max-[419px]:mt-1.5 max-[419px]:min-w-0 max-[419px]:self-center desktop:text-[21px] min-[1181px]:col-auto min-[1181px]:row-auto min-[1181px]:flex min-[1181px]:min-h-(--photo) min-[1181px]:items-center min-[1181px]:justify-end min-[1181px]:self-start"
                isWaiting={busyIds.includes(id)}
            />
        </div>
    );
}
