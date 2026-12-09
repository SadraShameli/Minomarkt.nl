import type { OverflowSection } from './OverflowSection';

export interface OverflowPage {
    categoryIds: readonly number[];
    columns: readonly (readonly OverflowSection[])[];
}
