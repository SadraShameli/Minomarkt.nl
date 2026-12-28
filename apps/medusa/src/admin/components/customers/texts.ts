import { numberText } from '@minomarkt/shared/format';

export function signedPoints(points: number): string {
    return numberText(points, { signDisplay: 'exceptZero' });
}
