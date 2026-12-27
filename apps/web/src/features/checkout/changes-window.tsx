'use client';

import { amountText } from '@minomarkt/shared/amounts';
import type { ProblemCode } from '@minomarkt/shared/problems';
import type { ProblemValues } from '@minomarkt/shared/shapes/problem';
import { TotalChangeKind } from '@minomarkt/shared/values/order';
import { useLocale, useTranslations } from 'next-intl';

import { LateConfirmDialog } from '~/components/late-confirm-dialog';

export type ChangedTotal = ProblemValues<typeof ProblemCode.TotalChanged>;

type Change = ChangedTotal['changes'][number];

function keyOf({ change, id, subject }: Change): string {
    return `${subject} ${change} ${id}`;
}

function OldAndNew({
    newText,
    oldCents,
}: {
    readonly newText: string;
    readonly oldCents: number;
}) {
    const t = useTranslations('checkout.changes');
    const locale = useLocale();

    return (
        <span className="text-end tabular-nums">
            <del>
                <span className="sr-only">{t('was')} </span>
                {amountText(oldCents, { locale })}
            </del>{' '}
            <strong className="font-bold">
                <span className="sr-only">{t('now')} </span>
                {newText}
            </strong>
        </span>
    );
}

export function ChangesWindow({
    buttonText,
    changed,
    onAgree,
    onLeave,
}: {
    readonly buttonText: string;
    readonly changed: ChangedTotal | null;
    readonly onAgree: () => void;
    readonly onLeave: () => void;
}) {
    const t = useTranslations('checkout.changes');
    const amounts = useTranslations('common.amounts');
    const shop = useTranslations('problems.shop');
    const locale = useLocale();

    return (
        <LateConfirmDialog
            cancelLabel={t('leave')}
            confirmLabel={buttonText}
            description={t('description')}
            onClose={onLeave}
            onConfirm={onAgree}
            open={changed !== null}
            title={shop('totalChanged')}
        >
            {changed && (
                <ul className="grid gap-space-11-12">
                    {changed.changes.map((change) => (
                        <li
                            className="flex justify-between gap-space-16-20"
                            key={keyOf(change)}
                        >
                            <span className="min-w-0 wrap-anywhere">
                                {change.name}
                            </span>
                            <OldAndNew
                                newText={
                                    change.change === TotalChangeKind.Gone
                                        ? t('gone')
                                        : amountText(change.newCents, {
                                              locale,
                                          })
                                }
                                oldCents={change.oldCents}
                            />
                        </li>
                    ))}
                    <li className="flex justify-between gap-space-16-20 border-t-2 border-primary-200 pt-space-11-12 font-bold">
                        <span>{amounts('total')}</span>
                        <OldAndNew
                            newText={amountText(changed.newCents, { locale })}
                            oldCents={changed.oldCents}
                        />
                    </li>
                </ul>
            )}
        </LateConfirmDialog>
    );
}
