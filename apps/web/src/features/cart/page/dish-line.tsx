'use client';

import { amountText } from '@minomarkt/shared/amounts';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CartLine } from '@minomarkt/shared/shapes/cart';
import { useLocale, useTranslations } from 'next-intl';

import { GlidingNumber, Waiting, WaitingPart } from '~/components/page/waiting';
import { useCart } from '~/features/cart/cart-provider';
import { openWindow, WindowKind } from '~/features/dish';
import { DishPhoto, SaveDish } from '~/features/menu';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';

import { LineChoices } from './line-choices';
import { LineControls } from './line-controls';

const PHOTO_SIZES =
    '(max-width: 359px) 52px, (max-width: 50em) 72px, (max-width: 73.75em) 104px, 124px';

const LAYOUT =
    'relative grid grid-cols-[var(--photo)_minmax(0,1fr)_auto] gap-x-3 p-3.5 [--photo:72px] max-[359px]:[--photo:52px] desktop:gap-x-6 desktop:py-5 desktop:pe-7 desktop:ps-5 desktop:[--photo:104px] min-[1001px]:max-[1180px]:gap-x-4 min-[1001px]:max-[1180px]:p-5 min-[1001px]:max-[1180px]:[--photo:88px] min-[1181px]:grid-cols-[var(--photo)_minmax(0,1fr)_auto_92px] min-[1181px]:items-center min-[1181px]:[--photo:124px]';

const WORDS =
    'max-[1180px]:contents max-[1180px]:*:col-span-2 max-[1180px]:*:col-start-2';

export function LineTotal({
    cents,
    className,
    isWaiting = false,
}: {
    readonly cents: number;
    readonly className?: string;
    readonly isWaiting?: boolean | undefined;
}) {
    const locale = useLocale();

    return (
        <p className={className}>
            <Waiting isWaiting={isWaiting} render={<span />}>
                <WaitingPart>
                    <GlidingNumber>
                        {amountText(cents, { locale })}
                    </GlidingNumber>
                </WaitingPart>
            </Waiting>
        </p>
    );
}

function DishName({ line }: { readonly line: CartLine }) {
    const { name, problems } = line;
    const isGone = problems.some(({ code }) => code === ProblemCode.DishGone);

    return (
        <h2 className="self-baseline text-[18px] leading-[1.1] font-extrabold tracking-[-0.02em] wrap-break-word max-[1180px]:col-span-1! max-[419px]:col-span-2! max-[359px]:text-[16px] desktop:text-[24px] min-[1001px]:max-[1180px]:text-[21px]">
            {isGone ? (
                unbroken(name)
            ) : (
                <Link
                    className="after:absolute after:inset-y-0 after:start-0 after:w-[calc(var(--photo)+20px)]"
                    href={routes.dish(line)}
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
    isEarly,
    isFirst,
    line,
    onRemove,
}: {
    readonly isEarly: boolean;
    readonly isFirst: boolean;
    readonly line: CartLine;
    readonly onRemove: () => void;
}) {
    const t = useTranslations('cart.line');
    const common = useTranslations('common');
    const locale = useLocale();
    const { cartClient } = useCart();
    const {
        googleId,
        googleName,
        id,
        name,
        photo,
        pieceCents,
        pieces,
        unit,
        wasPieceCents,
    } = line;

    return (
        <div className={LAYOUT}>
            <div className="relative row-span-6 self-start [--wishlist-gap:6px] [--wishlist-size:36px] min-[1181px]:row-span-1">
                <DishPhoto
                    className="size-(--photo) rounded-[17px] desktop:rounded-[24px]"
                    isEarly={isEarly}
                    isFirst={isFirst}
                    photo={photo && { ...photo, alternativeText: '' }}
                    sizes={PHOTO_SIZES}
                />
                <SaveDish
                    dish={{
                        googleId,
                        googleName,
                        id: line.dishId,
                        name,
                        offer: null,
                        photo,
                        priceCents: pieceCents,
                        requiredCents: 0,
                    }}
                />
            </div>
            <div className={WORDS}>
                <DishName line={line} />
                <p className="mt-1.5 text-[15px] max-[419px]:col-span-1! desktop:text-[17px]">
                    {wasPieceCents !== null && (
                        <>
                            <del>
                                {amountText(wasPieceCents, { locale })}
                            </del>{' '}
                        </>
                    )}
                    {amountText(pieceCents, { locale })}{' '}
                    {common(`price.unit.${unit}`)}
                </p>
                <LineChoices
                    line={line}
                    onOpen={(opener) => {
                        void openWindow({
                            address: line.address,
                            change: line,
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
                    void cartClient.wantLine(id, wanted);
                }}
                onRemove={onRemove}
                pieces={pieces}
                removeText={t('remove', { name })}
            />
            <LineTotal
                cents={line.totalCents}
                className="col-start-3 row-start-1 min-w-[4.4em] self-baseline text-end text-[17px] leading-[1.1] font-extrabold whitespace-nowrap tabular-nums max-[419px]:row-start-2 max-[419px]:mt-1.5 max-[419px]:min-w-0 max-[419px]:self-center desktop:text-[21px] min-[1181px]:col-auto min-[1181px]:row-auto min-[1181px]:flex min-[1181px]:min-h-(--photo) min-[1181px]:items-center min-[1181px]:justify-end min-[1181px]:self-start"
            />
        </div>
    );
}
