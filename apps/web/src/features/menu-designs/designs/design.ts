import type { ComponentType, ReactNode } from 'react';

import type {
    DesignSettings,
    DesignValues,
} from '~/features/menu-designs/design-fields';
import type { ScreenFormat } from '~/features/menu-designs/format/screen-format';
import type { MenuIndex } from '~/features/menu-designs/menu/menu-index';
import type { SheetTranslator } from '~/features/menu-designs/menu/menu-words';
import type { Messages } from '~/lib/i18n/messages';

export const DesignKey = {
    Classic: 'classic',
    Creme: 'creme',
    Trifold: 'trifold',
    Table: 'table',
    GrillMenu: 'grillmenu',
    MenuCard: 'menucard',
} as const;

export type DesignKey = (typeof DesignKey)[keyof typeof DesignKey];

export const DesignPurpose = {
    Tv: 'tv',
    Print: 'print',
    Fold: 'fold',
} as const;

export type DesignPurpose = (typeof DesignPurpose)[keyof typeof DesignPurpose];

export type DesignSize = keyof Messages['menuBoard']['sizes'];

export interface DesignScreen {
    readonly content: ReactNode;
    readonly key: string;
    readonly title: string;
}

export interface DesignSource<Settings extends DesignSettings> {
    readonly menu: MenuIndex;
    readonly t: SheetTranslator;
    readonly values: DesignValues<Settings>;
}

export interface MeasuredScreensProps<Settings extends DesignSettings> {
    readonly onScreens: (screens: readonly DesignScreen[]) => void;
    readonly source: DesignSource<Settings>;
}

interface DesignFacts<Settings extends DesignSettings> {
    readonly format: ScreenFormat;
    readonly key: DesignKey;
    readonly onlyKinds?: (source: DesignSource<Settings>) => readonly string[];
    readonly purpose: DesignPurpose;
    readonly size: DesignSize;
}

interface KnownScreens<Settings extends DesignSettings> {
    readonly MeasuredScreens?: never;
    readonly screens: (
        source: DesignSource<Settings>,
    ) => readonly DesignScreen[];
}

interface MeasuredScreens<Settings extends DesignSettings> {
    readonly MeasuredScreens: ComponentType<MeasuredScreensProps<Settings>>;
    readonly screens?: never;
}

type DesignOf<Settings extends DesignSettings> = DesignFacts<Settings> &
    (KnownScreens<Settings> | MeasuredScreens<Settings>);

export type Design = DesignOf<DesignSettings>;

export function defineDesign<Settings extends DesignSettings>(
    design: DesignOf<Settings>,
): Design {
    return design as Design;
}
