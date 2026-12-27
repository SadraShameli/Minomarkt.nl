'use server';

import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import type { Received } from '@minomarkt/shared/shapes/basics';
import { StockAlertInput } from '@minomarkt/shared/shapes/own-dishes';

import { askStockAlert } from '~/server/shop';

export async function submitStockAlert(
    form: StockAlertInput,
): Promise<Received | Refusal> {
    const input = StockAlertInput.safeParse(form);
    return input.success
        ? askStockAlert(input.data)
        : {
              code: ProblemCode.DetailsMissing,
              values: {
                  fields: [{ fault: DetailFault.Invalid, field: 'email' }],
              },
          };
}
