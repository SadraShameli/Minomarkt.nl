import { Id } from '@minomarkt/shared/shapes/basics';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import type { CollapsibleField, Field } from 'payload';
import * as z from 'zod';

import { photo } from '~/content/fields/photo';
import { ShopItemKind, shopItems } from '~/content/fields/shop-items';
import { usualText } from '~/content/utilities/usual-text';
import type { Messages } from '~/lib/i18n/messages';

const SettingKind = {
    Categories: 'categories',
    Image: 'image',
    Products: 'products',
    Text: 'text',
    Toggle: 'toggle',
} as const;

export type SettingKind = (typeof SettingKind)[keyof typeof SettingKind];

interface ListSetting {
    readonly kind: typeof SettingKind.Categories | typeof SettingKind.Products;
    readonly label: string;
}

interface ImageSetting {
    readonly kind: typeof SettingKind.Image;
    readonly label: string;
}

interface TextSetting {
    readonly kind: typeof SettingKind.Text;
    readonly label: string;
    readonly start: ReturnType<typeof usualText>;
}

interface ToggleSetting {
    readonly kind: typeof SettingKind.Toggle;
    readonly label: string;
    readonly start: boolean;
}

export type DesignSetting =
    ImageSetting | ListSetting | TextSetting | ToggleSetting;

export type DesignSettings = Readonly<Record<string, DesignSetting>>;

type ValueOf<Setting extends DesignSetting> = Setting extends ListSetting
    ? readonly Id[]
    : Setting extends TextSetting
      ? string
      : Setting extends ToggleSetting
        ? boolean
        : Photo | null;

export type DesignValues<Settings extends DesignSettings> = {
    readonly [Name in keyof Settings]: ValueOf<Settings[Name]>;
};

export interface KnownItems {
    readonly categoryIds: ReadonlySet<Id>;
    readonly dishIds: ReadonlySet<Id>;
}

export function categories(label: string): ListSetting {
    return { kind: SettingKind.Categories, label };
}

export function products(label: string): ListSetting {
    return { kind: SettingKind.Products, label };
}

export function image(label: string): ImageSetting {
    return { kind: SettingKind.Image, label };
}

export function text(
    label: string,
    start: (texts: Messages['menuStarts']) => string = () => '',
): TextSetting {
    return {
        kind: SettingKind.Text,
        label,
        start: usualText(({ menuStarts }) => start(menuStarts)),
    };
}

export function toggle(label: string, start: boolean): ToggleSetting {
    return { kind: SettingKind.Toggle, label, start };
}

function fieldOf(name: string, setting: DesignSetting): Field {
    const { label } = setting;
    switch (setting.kind) {
        case SettingKind.Categories: {
            return shopItems({ kind: ShopItemKind.Category, label, name });
        }
        case SettingKind.Products: {
            return shopItems({ kind: ShopItemKind.Dish, label, name });
        }
        case SettingKind.Image: {
            return photo({ label, name });
        }
        case SettingKind.Text: {
            return {
                defaultValue: setting.start,
                label,
                localized: true,
                name,
                type: 'text',
            };
        }
        case SettingKind.Toggle: {
            return {
                defaultValue: setting.start,
                label,
                name,
                type: 'checkbox',
            };
        }
    }
}

export function designFields(settings: DesignSettings): Field[] {
    return Object.entries(settings).map(([name, setting]) =>
        fieldOf(name, setting),
    );
}

export function designGroup(
    label: string,
    settings: DesignSettings,
): CollapsibleField {
    return {
        admin: { initCollapsed: true },
        fields: designFields(settings),
        label,
        type: 'collapsible',
    };
}

function knownIds(known: ReadonlySet<Id>) {
    return z
        .array(Id)
        .nullish()
        .transform((ids) => (ids ?? []).filter((id) => known.has(id)));
}

function shapeOf(
    setting: DesignSetting,
    { categoryIds, dishIds }: KnownItems,
    locale: Locale,
): z.ZodType<Id[] | Photo | boolean | string | null> {
    switch (setting.kind) {
        case SettingKind.Categories: {
            return knownIds(categoryIds);
        }
        case SettingKind.Products: {
            return knownIds(dishIds);
        }
        case SettingKind.Image: {
            return Photo.nullish().transform((shown) => shown ?? null);
        }
        case SettingKind.Text: {
            return z
                .string()
                .nullish()
                .transform(
                    (words) => words?.trim() || setting.start({ locale }),
                );
        }
        case SettingKind.Toggle: {
            return z
                .boolean()
                .nullish()
                .transform((isOn) => isOn ?? setting.start);
        }
    }
}

export function readDesignValues<Settings extends DesignSettings>(
    settings: Settings,
    stored: Readonly<Record<string, unknown>>,
    known: KnownItems,
    locale: Locale = DEFAULT_LOCALE,
): DesignValues<Settings> {
    return Object.fromEntries(
        Object.entries(settings).map(([name, setting]) => {
            const shape = shapeOf(setting, known, locale);
            const value = shape.safeParse(stored[name]);
            if (value.success) {
                return [name, value.data];
            }
            console.error(`The menu design has a wrong value in ${name}.`);
            return [name, shape.parse(null)];
        }),
    ) as DesignValues<Settings>;
}
