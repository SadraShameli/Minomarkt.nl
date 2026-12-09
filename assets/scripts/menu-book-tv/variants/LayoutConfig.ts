import type { ImageData, LayoutValues } from '~/scripts/menu-book-tv/types';

export interface CategoryPlacement {
    readonly boxedProducts: ReadonlySet<number>;
    readonly placedCategories: ReadonlySet<number>;
}

export abstract class LayoutConfig<
    L extends string,
    T extends string,
    F extends string = never,
    I extends string = never,
> implements CategoryPlacement {
    protected abstract readonly boxedFields: readonly L[];

    protected abstract readonly categoryFields: readonly L[];

    constructor(private readonly values: LayoutValues) {}

    get boxedProducts(): ReadonlySet<number> {
        return this.ids(this.boxedFields);
    }

    get placedCategories(): ReadonlySet<number> {
        return this.ids(this.categoryFields);
    }

    list(field: L): readonly number[] {
        const value = this.values[field];
        return Array.isArray(value) ? value : [];
    }

    text(field: T): string {
        const value = this.values[field];
        return typeof value === 'string' ? value : '';
    }

    flag(field: F): boolean {
        return this.values[field] === true;
    }

    image(field: I): ImageData | null {
        const value = this.values[field];
        return typeof value === 'object' &&
            value !== null &&
            !Array.isArray(value)
            ? value
            : null;
    }

    ids(fields: readonly L[]): ReadonlySet<number> {
        return new Set(fields.flatMap((field) => this.list(field)));
    }
}
