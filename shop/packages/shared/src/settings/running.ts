import * as z from 'zod';

export const RunningSettings = z.object({
    jobsStopped: z.boolean().default(false),
});

export type RunningSettings = z.infer<typeof RunningSettings>;
