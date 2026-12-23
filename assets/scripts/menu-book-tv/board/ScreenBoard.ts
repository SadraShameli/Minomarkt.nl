import { ScreenPurpose } from '~/scripts/menu-book-tv/format';

import type { BoardScreen } from './BoardScreen';
import type { DesignScreens } from './DesignScreens';

export interface DesignGroup {
    readonly purpose: ScreenPurpose;
    readonly designs: readonly DesignScreens[];
}

export interface ChosenDesign {
    readonly design: DesignScreens;
    readonly screens: readonly BoardScreen[];
}

export class ScreenBoard {
    constructor(
        readonly designs: readonly DesignScreens[],
        private readonly selection: ReadonlySet<string>,
    ) {}

    get groups(): DesignGroup[] {
        return Object.values(ScreenPurpose)
            .map((purpose) => ({
                designs: this.designs.filter(
                    (design) => design.purpose === purpose,
                ),
                purpose,
            }))
            .filter(({ designs }) => designs.length > 0);
    }

    get screens(): BoardScreen[] {
        return this.designs.flatMap(({ screens }) => screens);
    }

    get chosen(): BoardScreen[] {
        return this.screens.filter(({ id }) => this.selection.has(id));
    }

    get chosenDesigns(): ChosenDesign[] {
        return this.designs
            .map((design) => ({ design, screens: this.chosenOf(design) }))
            .filter(({ screens }) => screens.length > 0);
    }

    chosenOf(design: DesignScreens): BoardScreen[] {
        return design.screens.filter(({ id }) => this.selection.has(id));
    }

    isChosen(screen: BoardScreen): boolean {
        return this.selection.has(screen.id);
    }

    existing(ids: readonly string[]): string[] {
        const known = new Set(this.screens.map(({ id }) => id));

        return ids.filter((id) => known.has(id));
    }
}
