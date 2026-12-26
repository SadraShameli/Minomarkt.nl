import { toast, usePrompt } from '@medusajs/ui';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/problems';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { askShop } from './ask-shop.ts';
import type { ShopAnswer } from './ask-shop.ts';

export interface ConfirmedAction {
    readonly address: `/admin/shop/${string}`;
    readonly body?: Readonly<Record<string, unknown>>;
    readonly confirmText?: string;
    readonly method?: 'DELETE' | 'POST';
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
        toast.warning(
            problem === null
                ? general
                : t(`problems.${problem.code}`, { defaultValue: general }),
        );
    }

    async function askAndConfirm({
        address,
        body = {},
        confirmText,
        method = 'POST',
        title,
    }: ConfirmedAction): Promise<Outcome> {
        let asked = await askShop(address, { body, method });
        while (
            !asked.isDone &&
            asked.problem?.code === ProblemCode.NeedsConfirmation
        ) {
            const { code, lines } = asked.problem.values;
            const isConfirmed = await prompt({
                cancelText: t('confirm.cancel'),
                confirmText: confirmText ?? t('confirm.confirm'),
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
            explain(asked.problem);
        }
        return asked;
    }

    async function run(action: ConfirmedAction): Promise<Outcome> {
        setIsRunning(true);
        try {
            return await askAndConfirm(action);
        } catch {
            explain(null);
            return { isDone: false, problem: null };
        } finally {
            setIsRunning(false);
        }
    }

    return { isRunning, run };
}
