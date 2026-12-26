import type { ReportCell } from '@minomarkt/emails/lib/report-value';
import { toEuros } from '@minomarkt/money';
import {
    ReportBlockKind,
    ReportValueKind,
} from '@minomarkt/shared/shapes/report';
import { z } from 'zod';

import {
    DISH_COLUMNS,
    readDeposits,
} from '../../workflows/reports/read/deposits.ts';
import {
    defineCommand,
    defineWork,
    type Row,
    WITHOUT_WORD,
} from '../shop-runner/define-command.ts';

const DepositsInput = z.strictObject({
    category: z.string().trim().min(1).max(200).optional(),
});

function valueOf(cell: ReportCell): Row[string] {
    if (cell === null) {
        return null;
    }
    return cell.kind === ReportValueKind.Cents
        ? toEuros(cell.value)
        : cell.value;
}

export default defineCommand({
    summary: 'Statiegeld',
    works: {
        [WITHOUT_WORD]: defineWork({
            changes: false,
            input: DepositsInput,
            run: async ({ scope }, { category = null }) => {
                const { blocks } = await readDeposits(scope, {
                    category,
                    period: null,
                });
                const [firstColumn] = DISH_COLUMNS;
                return {
                    rows: blocks.flatMap((block) =>
                        block.kind === ReportBlockKind.Table &&
                        block.columns[0] === firstColumn
                            ? block.rows.map((cells) =>
                                  Object.fromEntries(
                                      block.columns.map((column, place) => [
                                          column.toLowerCase(),
                                          valueOf(cells[place] ?? null),
                                      ]),
                                  ),
                              )
                            : [],
                    ),
                };
            },
            summary:
                'Toont elk gerecht met statiegeld, en met een categorie ook de gerechten zonder: [category=]',
        }),
    },
});
