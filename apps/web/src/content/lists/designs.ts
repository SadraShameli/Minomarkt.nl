import type { Field } from 'payload';

import { classic } from '~/content/designs/classic';
import { creme } from '~/content/designs/creme';
import { grillmenu } from '~/content/designs/grillmenu';
import { menucard } from '~/content/designs/menucard';
import { table } from '~/content/designs/table';
import { trifold } from '~/content/designs/trifold';

export interface MenuDesign {
    readonly fields: Field[];
    readonly label: string;
    readonly slug: string;
}

export const designs: MenuDesign[] = [
    classic,
    creme,
    grillmenu,
    menucard,
    table,
    trifold,
];
