import { amountText } from '@minomarkt/shared/amounts';
import { isolated } from '@minomarkt/shared/isolated';
import type { Package } from '@minomarkt/shared/shapes/catalogue';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { priceNow } from '~/features/menu';
import { cn } from '~/lib/utils';

import type { PackedDish } from './package-contents';

interface PackageReceiptProps {
    readonly children: ReactNode;
    readonly offered: Package;
    readonly packed: readonly PackedDish[];
}

interface ReceiptLineProps {
    readonly amount: ReactNode;
    readonly className?: string;
    readonly label: string;
}

const TITLE_ID = 'package-receipt-title';

function ReceiptLine({ amount, className, label }: ReceiptLineProps) {
    return (
        <div
            className={cn(
                'flex justify-between gap-space-16-18 py-[5px] leading-[1.3] large-text:flex-wrap large-text:gap-y-0',
                className,
            )}
        >
            <dt>{label}</dt>
            <dd className="font-bold whitespace-nowrap large-text:ms-auto">
                {amount}
            </dd>
        </div>
    );
}

export function PackageReceipt({
    children,
    offered: { dishesCents, priceCents, savingCents },
    packed,
}: PackageReceiptProps) {
    const t = useTranslations('dish.receipt');
    const locale = useLocale();

    return (
        <Enter
            className="mt-4 rounded-[24px] bg-primary-100 p-5 tabular-nums desktop:sticky desktop:top-[120px] desktop:mt-0 desktop:rounded-[36px] desktop:p-8 narrow:static narrow:mt-8"
            effect={EntranceEffect.Card}
            render={
                <aside
                    aria-labelledby={TITLE_ID}
                    data-bar-rival=""
                    data-messages-beside=""
                />
            }
        >
            <h3
                className="mb-space-16-18 text-27-32 leading-none font-extrabold tracking-[-0.02em]"
                id={TITLE_ID}
            >
                {t('title')}
            </h3>
            <dl>
                {packed.map(({ dish, id, pieces }) => {
                    const cents = priceNow(dish);
                    return (
                        <ReceiptLine
                            amount={
                                cents === null
                                    ? null
                                    : amountText(cents * pieces, { locale })
                            }
                            key={id}
                            label={`${pieces}× ${dish.name}`}
                        />
                    );
                })}
            </dl>
            {priceCents !== null && (
                <dl className="mt-space-12-14 border-t-2 border-primary-300 pt-space-12-14">
                    {savingCents > 0 && dishesCents !== null && (
                        <>
                            <ReceiptLine
                                amount={
                                    <del>
                                        {amountText(dishesCents, { locale })}
                                    </del>
                                }
                                label={t('apart')}
                            />
                            <ReceiptLine
                                amount={isolated(
                                    `−${amountText(savingCents, { locale })}`,
                                    locale,
                                )}
                                className="font-bold text-primary-700"
                                label={t('saving')}
                            />
                        </>
                    )}
                    <ReceiptLine
                        amount={amountText(priceCents, { locale })}
                        className="items-end text-18-20 font-bold [&>dd]:text-35-42 [&>dd]:leading-none [&>dd]:font-extrabold [&>dd]:tracking-[-0.02em]"
                        label={t('price')}
                    />
                </dl>
            )}
            {children}
        </Enter>
    );
}
