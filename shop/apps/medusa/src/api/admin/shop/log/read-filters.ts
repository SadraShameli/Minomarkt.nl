import * as z from 'zod';

import { LogFilters } from '../../../../modules/staff/log-overview.ts';
import { readBody } from '../../../../workflows/settings/input.ts';

const LogQuestion = LogFilters.extend({
    page: z.coerce.number().int().min(1).default(1),
});

export interface LogQuestion {
    readonly filters: LogFilters;
    readonly page: number;
}

export function readLogQuestion(query: unknown): LogQuestion {
    const { page, ...filters } = readBody(LogQuestion, query);
    return { filters, page };
}
