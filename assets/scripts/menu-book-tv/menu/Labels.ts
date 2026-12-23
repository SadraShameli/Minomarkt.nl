import type { MenuLabel } from './MenuLabel';

const PLACES = /%(?:(\d)\$)?s/g;

export class Labels {
    constructor(private readonly texts: Readonly<Record<MenuLabel, string>>) {}

    text(label: MenuLabel): string {
        return this.texts[label];
    }

    fill(label: MenuLabel, ...values: readonly (string | number)[]): string {
        return this.text(label).replace(PLACES, (_place, number?: string) =>
            String(values[number === undefined ? 0 : Number(number) - 1] ?? ''),
        );
    }
}
