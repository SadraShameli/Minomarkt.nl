import { ReportBlockKind } from '@minomarkt/shared/shapes/report';
import { defineCommand } from 'citty';

import { tableRows } from '~/cli/table-rows';
import { FORMAT_ARGS, ui } from '~/cli/ui';
import { NoInput, show } from '~/cli/work';
import { readPreorders } from '~/workflows/reports/read/preorders';

export const command = defineCommand({
    args: FORMAT_ARGS,
    meta: {
        description: 'Show the preorders from today, and what is left',
        name: 'preorders',
    },
    run: ({ args }) =>
        show(args, {
            input: NoInput,
            run: async (scope) => {
                const { blocks } = await readPreorders(scope);
                ui.rows(
                    blocks.flatMap((block) =>
                        block.kind === ReportBlockKind.Table
                            ? tableRows(block).map((row) => ({
                                  dag: block.title,
                                  ...row,
                              }))
                            : [],
                    ),
                    args.format,
                );
            },
        }),
});
