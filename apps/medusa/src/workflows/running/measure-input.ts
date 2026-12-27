import { MeasuredWork } from '@minomarkt/shared/shapes/report';
import { z } from 'zod';

export const ALL_MEASUREMENTS = 'all';

export const MeasureBody = z.strictObject({
    kind: z.enum(MeasuredWork).nullable(),
    minutes: z.int().min(1).max(1440),
    sharePercent: z.number().min(0.01).max(100),
    slowerThanMilliseconds: z.int().nonnegative().nullable(),
});

export type MeasureBody = z.infer<typeof MeasureBody>;

export const RemoveMeasurementBody = z.strictObject({
    confirmation: z.string().min(1).max(200).optional(),
});

export type RemoveMeasurementBody = z.infer<typeof RemoveMeasurementBody>;
