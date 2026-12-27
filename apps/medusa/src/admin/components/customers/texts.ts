import { dateText } from '@minomarkt/emails/lib/dutch';
import type { Day } from '@minomarkt/shared/shapes/basics';

const signed = new Intl.NumberFormat('nl-NL', { signDisplay: 'exceptZero' });

export function signedPoints(points: number): string {
    return signed.format(points);
}

export function dayText(day: Day): string {
    return dateText(`${day}T12:00:00Z`);
}
