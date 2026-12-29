'use server';

import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import type { Received } from '@minomarkt/shared/shapes/basics';
import { StockAlertInput } from '@minomarkt/shared/shapes/own-dishes';

import { HumanAction } from '~/lib/human-action';
import { checkHuman, HumanState } from '~/server/human-check';
import { askStockAlert } from '~/server/shop';

export async function submitStockAlert(
    form: StockAlertInput,
    token: string | null,
): Promise<Received | Refusal> {
    const input = StockAlertInput.safeParse(form);
    if (!input.success) {
        return {
            code: ProblemCode.DetailsMissing,
            values: {
                fields: [{ fault: DetailFault.Invalid, field: 'email' }],
            },
        };
    }
    const state = await checkHuman(token, HumanAction.StockAlert);
    return state === HumanState.Refused
        ? { code: ProblemCode.NotVerified, values: {} }
        : askStockAlert(input.data);
}
