import type { PointsForSite } from '@minomarkt/shared/shapes/site-settings';
import {
    PointsExpiry,
    PointsMaximum,
    PointsRounding,
} from '@minomarkt/shared/values/order';

export const POINTS: PointsForSite = {
    earnRate: 1,
    enabled: true,
    expiry: PointsExpiry.Never,
    expiryDays: 365,
    maximumKind: PointsMaximum.None,
    maximumValue: 0,
    minimumPoints: 50,
    pointValueHundredths: 500,
    reverseOnCancel: true,
    rounding: PointsRounding.Floor,
};
