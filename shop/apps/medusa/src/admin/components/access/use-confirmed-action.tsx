import { toast, usePrompt } from '@medusajs/ui';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ProblemValues, ShopProblem } from '@minomarkt/shared/problems';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { askShop } from './ask-shop.ts';
import type { ShopAnswer } from './ask-shop.ts';

type Question = ProblemValues<typeof ProblemCode.NeedsConfirmation>;

export interface ConfirmedAction {
    readonly address: `/admin/shop/${string}`;
    readonly body?: Readonly<Record<string, unknown>>;
    readonly cancelText?: string;
    readonly confirmText?: string | ((question: Question) => string);
    readonly method?: 'DELETE' | 'POST';
    readonly onRefused?: (problem: ShopProblem | null) => void;
    readonly title: string;
}

type Outcome =
    | ShopAnswer
    | { readonly isCancelled: true; readonly isDone: false };

export function useConfirmedAction() {
    const [isRunning, setIsRunning] = useState(false);
    const prompt = usePrompt();
    const { t } = useTranslation('access');

    function explain(problem: ShopProblem | null): void {
        const general = t('problems.general');
        const names =
            problem?.code === ProblemCode.StillUsed
                ? problem.values.by.map(({ name }) => name).join(', ')
                : '';
        toast.warning(
            problem === null
                ? general
                : t(`problems.${problem.code}`, {
                      defaultValue: general,
                      names,
                  }),
        );
    }

    async function askAndConfirm({
        address,
        body = {},
        cancelText,
        confirmText,
        method = 'POST',
        onRefused = explain,
        title,
    }: ConfirmedAction): Promise<Outcome> {
        let asked = await askShop(address, { body, method });
        while (
            !asked.isDone &&
            asked.problem?.code === ProblemCode.NeedsConfirmation
        ) {
            const { code, lines } = asked.problem.values;
            const isConfirmed = await prompt({
                cancelText: cancelText ?? t('confirm.cancel'),
                confirmText:
                    (typeof confirmText === 'function'
                        ? confirmText(asked.problem.values)
                        : confirmText) ?? t('confirm.confirm'),
                description: lines.join(' '),
                title,
                variant: 'confirmation',
            });
            if (!isConfirmed) {
                await askShop('/admin/shop/confirmations/cancel', {
                    body: { code },
                });
                return { isCancelled: true, isDone: false };
            }
            asked = await askShop(address, {
                body: { confirmation: code },
                method,
            });
        }
        if (!asked.isDone) {
            onRefused(asked.problem);
        }
        return asked;
    }

    async function run(action: ConfirmedAction): Promise<Outcome> {
        setIsRunning(true);
        try {
            return await askAndConfirm(action);
        } catch {
            (action.onRefused ?? explain)(null);
            return { isDone: false, problem: null };
        } finally {
            setIsRunning(false);
        }
    }

    return { isRunning, run };
}
