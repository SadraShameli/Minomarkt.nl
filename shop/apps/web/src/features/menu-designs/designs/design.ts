import type { ReactNode } from 'react';

import type { MenuDesignKind } from '~/content/collections/menu-designs';

import type { ScreenFormat } from '../format/screen-format';
import type { Word } from '../words';

export const DesignKey = {
    Classic: 'classic',
    Creme: 'creme',
    Trifold: 'trifold',
    Table: 'table',
    GrillMenu: 'grillmenu',
    MenuCard: 'menucard',
} as const satisfies typeof MenuDesignKind;

export type DesignKey = (typeof DesignKey)[keyof typeof DesignKey];

export const DesignPurpose = {
    Tv: 'tv',
    Print: 'print',
    Fold: 'fold',
} as const;

export type DesignPurpose =
    (typeof DesignPurpose)[keyof typeof DesignPurpose];

export interface DesignScreen {
    readonly content: ReactNode;
    readonly key: string;
    readonly title: string;
}

export interface Design {
    readonly format: ScreenFormat;
    readonly key: DesignKey;
    readonly purpose: DesignPurpose;
    readonly screens: () => readonly DesignScreen[];
    readonly sizeWord: Word;
}
