import { ReportBlockKind } from '@minomarkt/shared/shapes/report';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { tableRows } from '~/cli/table-rows';
import { FORMAT_ARGS, ui } from '~/cli/ui';
import { show } from '~/cli/work';
import { DISH_COLUMNS, readDeposits } from '~/workflows/reports/read/deposits';

export const command = defineCommand({
    args: {
        ...FORMAT_ARGS,
        category: {
            description: 'Also show the dishes without deposit of this one',
            type: 'string',
        },
    },
    meta: {
        description: 'Show every dish with a deposit',
        name: 'deposits',
    },
    run: ({ args }) =>
        show(args, {
            input: z.object({
                category: z.string().trim().min(1).max(200).optional(),
            }),
            run: async (scope, { category = null }) => {
                const { blocks } = await readDeposits(scope, {
                    category,
                    period: null,
                });
                const [firstColumn] = DISH_COLUMNS;
                ui.rows(
                    blocks.flatMap((block) =>
                        block.kind === ReportBlockKind.Table &&
                        block.columns[0] === firstColumn
                            ? tableRows(block)
                            : [],
                    ),
                    args.format,
                );
            },
        }),
});
