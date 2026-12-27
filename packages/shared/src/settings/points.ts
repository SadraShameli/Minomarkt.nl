import * as z from 'zod';

import { PointsForSite } from '../shapes/site-settings.ts';
import {
    PointsExpiry,
    PointsMaximum,
    PointsRounding,
} from '../values/order.ts';

const { shape } = PointsForSite;

export const PointsSettings = z
    .object({
        enabled: shape.enabled.default(true),
        earnRate: shape.earnRate.multipleOf(0.1).default(1),
        rounding: shape.rounding.default(PointsRounding.Floor),
        pointValueHundredths: shape.pointValueHundredths
            .multipleOf(100)
            .default(500),
        minimumPoints: shape.minimumPoints.default(50),
        maximumKind: shape.maximumKind.default(PointsMaximum.None),
        maximumValue: shape.maximumValue.multipleOf(0.01).default(0),
        expiry: shape.expiry.default(PointsExpiry.Never),
        expiryDays: shape.expiryDays.default(365),
        reverseOnCancel: shape.reverseOnCancel.default(true),
    })
    .refine(
        ({ maximumKind, maximumValue }) =>
            maximumKind !== PointsMaximum.Percent || maximumValue <= 100,
        { path: ['maximumValue'] },
    )
    .refine(
        ({ maximumKind, maximumValue }) =>
            maximumKind !== PointsMaximum.Fixed ||
            Number.isSafeInteger(maximumValue),
        { path: ['maximumValue'] },
    );

export type PointsSettings = z.infer<typeof PointsSettings>;
