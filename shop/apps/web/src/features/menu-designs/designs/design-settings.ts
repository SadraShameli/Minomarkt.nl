import { classicSettings } from '~/content/designs/classic';
import { cremeSettings } from '~/content/designs/creme';
import { grillmenuSettings } from '~/content/designs/grillmenu';
import { menucardSettings } from '~/content/designs/menucard';
import { tableSettings } from '~/content/designs/table';
import { trifoldSettings } from '~/content/designs/trifold';

import type { DesignSettings } from '~/features/menu-designs/design-fields';
import { DesignKey } from './design';

export const DESIGN_SETTINGS = {
    [DesignKey.Classic]: classicSettings,
    [DesignKey.Creme]: cremeSettings,
    [DesignKey.Trifold]: trifoldSettings,
    [DesignKey.Table]: tableSettings,
    [DesignKey.GrillMenu]: grillmenuSettings,
    [DesignKey.MenuCard]: menucardSettings,
} as const satisfies Record<DesignKey, DesignSettings>;
