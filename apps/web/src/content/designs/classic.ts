import type { MenuDesign } from '~/content/lists/make-lists';
import { designFields, image, toggle } from '~/features/menu-designs';

export const classicSettings = {
    classic_background_image: image('Achtergrondafbeelding'),
    classic_show_images: toggle("Categoriefoto's tonen", true),
    classic_show_allergens: toggle('Allergenen tonen', false),
    classic_uppercase_names: toggle('Productnamen in hoofdletters', true),
} as const;

export const classic: MenuDesign = {
    fields: designFields(classicSettings),
    label: 'TV · Klassiek',
    slug: 'classic',
};
