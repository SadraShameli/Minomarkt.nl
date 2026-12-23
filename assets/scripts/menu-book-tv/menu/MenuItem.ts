import type {
    ImageData,
    MenuProduct,
    ProductOption,
} from '~/scripts/menu-book-tv/types';

import type { FactValue } from './Fact';
import type { ProductLabelKey } from './ProductLabelKey';

import { OptionGroupLabel } from './OptionGroupLabel';

const SURCHARGES = new Intl.ListFormat('nl', { type: 'disjunction' });

export interface SizeGroup {
    columns: readonly string[];
    items: MenuItem[];
}

export class MenuItem {
    constructor(private readonly product: MenuProduct) {}

    static optionLabels(
        items: readonly MenuItem[],
        group: OptionGroupLabel,
    ): string[] {
        for (const item of items) {
            const labels = item.options(group).map((option) => option.label);
            if (labels.length > 0) {
                return labels;
            }
        }
        return [];
    }

    static optionValues(
        items: readonly MenuItem[],
        group: OptionGroupLabel,
    ): FactValue[] {
        const options = items.flatMap((item) => item.options(group));

        return MenuItem.optionLabels(items, group).map((label) => ({
            label,
            surcharge: SURCHARGES.format(
                new Set(
                    options
                        .filter((option) => option.label === label)
                        .map(({ surcharge }) => surcharge)
                        .filter((surcharge) => surcharge !== ''),
                ),
            ),
        }));
    }

    static sizeColumns(items: readonly MenuItem[]): string[] {
        const columns: string[] = [];
        for (const item of items) {
            for (const option of item.sizes) {
                if (!columns.includes(option.label)) {
                    columns.push(option.label);
                }
            }
        }
        return columns;
    }

    static sizeGroups(items: readonly MenuItem[]): SizeGroup[] {
        const groups = new Map<string, SizeGroup>();
        for (const item of items) {
            const columns = MenuItem.sizeColumns([item]);
            const key = columns.join('|');
            const group = groups.get(key) ?? { columns, items: [] };
            group.items.push(item);
            groups.set(key, group);
        }
        return Array.from(groups.values());
    }

    get id(): number {
        return this.product.id;
    }

    get title(): string {
        return this.product.title.replace(/(\d)\s+/g, '$1\u00a0');
    }

    get price(): string {
        return this.product.price;
    }

    get description(): string {
        const title = this.product.title.toLocaleLowerCase('nl');
        const repeatsTitle = this.product.ingredients
            .split(',')
            .every((ingredient) =>
                title.includes(ingredient.trim().toLocaleLowerCase('nl')),
            );
        return repeatsTitle ? '' : this.product.ingredients;
    }

    get image(): ImageData | null {
        return this.product.image;
    }

    get labels(): readonly ProductLabelKey[] {
        return this.product.labels;
    }

    options(group: OptionGroupLabel): ProductOption[] {
        return (
            this.product.optionGroups.find((entry) => entry.label === group)
                ?.options ?? []
        );
    }

    get sizes(): ProductOption[] {
        return this.options(OptionGroupLabel.Size);
    }

    get dearerSides(): ProductOption[] {
        return this.options(OptionGroupLabel.Side).filter(
            ({ surcharge }) => surcharge !== '',
        );
    }

    priceFor(size: string): string | null {
        return (
            this.sizes.find((option) => option.label === size)?.price ?? null
        );
    }
}
