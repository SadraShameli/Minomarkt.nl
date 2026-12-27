import { z } from 'zod';

import { Machine } from './machines.ts';

export const JobEnd = {
    Done: 0,
    Broken: 1,
    MemoryIsFull: 3,
} as const;

export const RESULTS_NAME = 'results.json';
export const MACHINE_SETTING = 'FINAL_ROUND_MACHINE';

export const RoundOrder = z.object({
    commit: z.string().regex(/^[\da-f]{40}$/),
    job: z.string(),
    machine: z.enum(Machine),
    round: z.string(),
    settings: z.record(z.string(), z.string()),
    steps: z.array(z.string()).min(1),
});

export type RoundOrder = z.infer<typeof RoundOrder>;
