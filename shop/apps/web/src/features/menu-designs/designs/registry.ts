import { classic } from './classic';
import { creme } from './creme';
import { type Design, DesignKey } from './design';
import { grillMenu } from './grillmenu';
import { menuCard } from './menucard';
import { table } from './table';
import { trifold } from './trifold';

export const DESIGNS: Readonly<Record<DesignKey, Design>> = {
    [DesignKey.Classic]: classic,
    [DesignKey.Creme]: creme,
    [DesignKey.Trifold]: trifold,
    [DesignKey.Table]: table,
    [DesignKey.GrillMenu]: grillMenu,
    [DesignKey.MenuCard]: menuCard,
};
