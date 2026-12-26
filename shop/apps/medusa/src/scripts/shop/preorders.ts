import { ReportBlockKind } from '@minomarkt/shared/shapes/report';

import { readPreorders } from '../../workflows/reports/read/preorders.ts';
import {
    defineCommand,
    defineWork,
    NoInput,
    WITHOUT_WORD,
} from '../shop-runner/define-command.ts';
import { tableRows } from '../shop-runner/table-rows.ts';

export default defineCommand({
    summary: 'Voorbestellingen',
    works: {
        [WITHOUT_WORD]: defineWork({
            changes: false,
            input: NoInput,
            run: async ({ scope }) => {
                const { blocks } = await readPreorders(scope);
                return {
                    rows: blocks.flatMap((block) =>
                        block.kind === ReportBlockKind.Table
                            ? tableRows(block).map((row) => ({
                                  dag: block.title,
                                  ...row,
                              }))
                            : [],
                    ),
                };
            },
            summary:
                'Toont de voorbestellingen vanaf vandaag, met wat er besteld en nog over is',
        }),
    },
});
