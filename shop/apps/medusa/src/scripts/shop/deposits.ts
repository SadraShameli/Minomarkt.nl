import { ReportBlockKind } from '@minomarkt/shared/shapes/report';
import { z } from 'zod';

import {
    DISH_COLUMNS,
    readDeposits,
} from '../../workflows/reports/read/deposits.ts';
import {
    defineCommand,
    defineWork,
    WITHOUT_WORD,
} from '../shop-runner/define-command.ts';
import { tableRows } from '../shop-runner/table-rows.ts';

const DepositsInput = z.strictObject({
    category: z.string().trim().min(1).max(200).optional(),
});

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
                            ? tableRows(block)
                            : [],
                    ),
                };
            },
            summary:
                'Toont elk gerecht met statiegeld, en met een categorie ook de gerechten zonder: [category=]',
        }),
    },
});
