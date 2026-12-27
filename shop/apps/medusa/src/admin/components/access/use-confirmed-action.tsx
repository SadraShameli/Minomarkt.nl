import { toast } from '@medusajs/ui';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ProblemValues, ShopProblem } from '@minomarkt/shared/problems';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { askQuestion } from './ask-question.tsx';
import { askShop } from './ask-shop.ts';
import type { ShopAnswer } from './ask-shop.ts';

type Question = ProblemValues<typeof ProblemCode.NeedsConfirmation>;

export type Refuse = (
    problem: ShopProblem | null,
    isUnanswered: boolean,
) => void;

export interface ConfirmedAction {
    readonly actionKey?: string;
    readonly address: `/admin/shop/${string}`;
    readonly body?: Readonly<Record<string, unknown>>;
    readonly cancelText?: string;
    readonly confirmText?: string | ((question: Question) => string);
    readonly method?: 'DELETE' | 'POST';
    readonly onRefused?: Refuse;
    readonly title: string;
}

type Outcome =
    | ShopAnswer
    | { readonly isCancelled: true; readonly isDone: false }
    | {
          readonly isDone: false;
          readonly isUnanswered: true;
          readonly problem: null;
      };

export function useConfirmedAction() {
    const [isRunning, setIsRunning] = useState(false);
    const { t } = useTranslation('access');

    function explain(
        problem: ShopProblem | null,
        isUnanswered: boolean,
    ): void {
        const general = t('problems.general');
        const names =
            problem?.code === ProblemCode.StillUsed
                ? problem.values.by.map(({ name }) => name).join(', ')
                : '';
        toast.warning(
            problem === null
                ? t(isUnanswered ? 'problems.no_answer' : 'problems.general')
                : t(`problems.${problem.code}`, {
                      defaultValue: general,
                      names,
                  }),
        );
    }

    async function askAndConfirm({
        actionKey,
        address,
        body = {},
        cancelText,
        confirmText,
        method = 'POST',
        onRefused = explain,
        title,
    }: ConfirmedAction): Promise<Outcome> {
        let asked = await askShop(address, { actionKey, body, method });
        while (
            !asked.isDone &&
            asked.problem?.code === ProblemCode.NeedsConfirmation
        ) {
            const { code, lines } = asked.problem.values;
            const isConfirmed = await askQuestion({
                cancelText: cancelText ?? t('confirm.cancel'),
                confirmText:
                    (typeof confirmText === 'function'
                        ? confirmText(asked.problem.values)
                        : confirmText) ?? t('confirm.confirm'),
                lines,
                title,
            });
            if (!isConfirmed) {
                await askShop('/admin/shop/confirmations/cancel', {
                    body: { code },
                }).catch(() => null);
                return { isCancelled: true, isDone: false };
            }
            asked = await askShop(address, {
                actionKey,
                body: { confirmation: code },
                method,
            });
        }
        if (!asked.isDone) {
            onRefused(asked.problem, false);
        }
        return asked;
    }

    async function run(action: ConfirmedAction): Promise<Outcome> {
        setIsRunning(true);
        try {
            return await askAndConfirm(action);
        } catch {
            (action.onRefused ?? explain)(null, true);
            return { isDone: false, isUnanswered: true, problem: null };
        } finally {
            setIsRunning(false);
        }
    }

    return { isRunning, run };
}
