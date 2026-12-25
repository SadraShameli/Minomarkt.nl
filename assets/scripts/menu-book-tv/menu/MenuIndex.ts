import type {
    MenuPayload,
    MenuSettings,
    MenuSubsection,
} from '~/scripts/menu-book-tv/types';

import type { Fact } from './Fact';
import type { OptionGroupLabel } from './OptionGroupLabel';

import { Business } from './Business';
import { Labels } from './Labels';
import { MenuDesign } from './MenuDesign';
import { MenuItem } from './MenuItem';
import { MenuLabel } from './MenuLabel';

const TITLE_NAMES = 3;

function comparable(name: string): string {
    return name.replaceAll('’', "'").toLocaleLowerCase('nl');
}

function sharedKind(names: readonly string[]): string | null {
    const [kind] = names
        .map((name) => name.split(' ').at(-1) ?? '')
        .sort((one, other) => one.length - other.length);

    return names.length > 1 &&
        kind !== undefined &&
        names.every((name) => comparable(name).endsWith(comparable(kind)))
        ? kind.charAt(0).toLocaleUpperCase('nl') + kind.slice(1)
        : null;
}

export class MenuIndex {
    private readonly categories = new Map<number, MenuSubsection>();

    private readonly products = new Map<number, MenuItem>();

    readonly labels: Labels;

    readonly designs: readonly MenuDesign[];

    readonly business: Business;

    constructor(readonly payload: MenuPayload) {
        this.labels = new Labels(payload.labels);
        this.business = new Business(payload.settings.business, this.labels);
        this.designs = payload.menus.map((data) => new MenuDesign(data));
        for (const section of payload.sections) {
            for (const subsection of section.subsections) {
                this.categories.set(subsection.id, subsection);
                for (const product of subsection.products) {
                    if (!this.products.has(product.id)) {
                        this.products.set(product.id, new MenuItem(product));
                    }
                }
            }
        }
    }

    get settings(): MenuSettings {
        return this.payload.settings;
    }

    get filledCategories(): MenuSubsection[] {
        return Array.from(this.categories.values()).filter(
            (category) => category.products.length > 0,
        );
    }

    title(categoryIds: readonly number[]): string {
        const names = this.existing(categoryIds).map(
            (category) => category.name,
        );
        const kind = sharedKind(names);
        if (kind !== null) {
            return kind;
        }
        if (names.length > TITLE_NAMES) {
            names.splice(TITLE_NAMES - 1);
            names.push(this.labels.text(MenuLabel.AndMore));
        }
        const last = names.pop();
        if (last === undefined) {
            return '';
        }
        return names.length > 0 ? `${names.join(', ')} & ${last}` : last;
    }

    titleOr(chosen: string, categoryIds: readonly number[]): string {
        const names = this.existing(categoryIds).map(({ name }) =>
            comparable(name),
        );
        const namesOneOfMore =
            names.length > 1 && names.includes(comparable(chosen));

        return chosen === '' || namesOneOfMore
            ? this.title(categoryIds)
            : chosen;
    }

    items(
        categoryIds: readonly number[],
        excluded: ReadonlySet<number> = new Set(),
    ): MenuItem[] {
        const seen = new Set<number>();
        const items: MenuItem[] = [];
        for (const category of this.existing(categoryIds)) {
            for (const product of category.products) {
                const item = this.products.get(product.id);
                if (item && !excluded.has(item.id) && !seen.has(item.id)) {
                    seen.add(item.id);
                    items.push(item);
                }
            }
        }
        return items;
    }

    itemsById(productIds: readonly number[]): MenuItem[] {
        return productIds.flatMap((id) => {
            const item = this.products.get(id);
            if (!item) {
                console.warn(`[Mino TV] product ${id} is not on the menu`);
                return [];
            }
            return [item];
        });
    }

    firstWithImage(
        categoryIds: readonly number[],
        excluded: ReadonlySet<number> = new Set(),
    ): MenuItem | null {
        return (
            this.items(categoryIds).find(
                (item) => item.image !== null && !excluded.has(item.id),
            ) ?? null
        );
    }

    photoBelow(
        categoryIds: readonly number[],
        excluded: ReadonlySet<number> = new Set(),
    ): MenuItem | null {
        const lowest = categoryIds.findLast(
            (id) => this.items([id]).length > 0,
        );

        return lowest === undefined
            ? null
            : this.firstWithImage([lowest], excluded);
    }

    facts(
        categoryIds: readonly number[],
        groups: readonly OptionGroupLabel[],
    ): Fact[] {
        const items = this.items(categoryIds);

        return groups
            .map((group) => ({
                label: group,
                values: MenuItem.optionValues(items, group),
            }))
            .filter((fact) => fact.values.length > 0);
    }

    firstName(categoryIds: readonly number[]): string {
        return this.existing(categoryIds)[0]?.name ?? '';
    }

    categoriesById(categoryIds: readonly number[]): MenuSubsection[] {
        return this.existing(categoryIds);
    }

    private existing(categoryIds: readonly number[]): MenuSubsection[] {
        return categoryIds.flatMap((id) => {
            const category = this.categories.get(id);
            if (!category) {
                console.warn(`[Mino TV] category ${id} is not on the menu`);
                return [];
            }
            return [category];
        });
    }
}
