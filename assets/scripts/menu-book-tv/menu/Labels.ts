import type { MenuLabel } from './MenuLabel';

export class Labels {
    constructor(private readonly texts: Readonly<Record<MenuLabel, string>>) {}

    text(label: MenuLabel): string {
        return this.texts[label];
    }
}
