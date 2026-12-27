import { ItemBox } from '~/features/menu-designs/kit/boxes';
import { ItemList, Legend, SectionTitle } from '~/features/menu-designs/kit/items/index';
import { CremeBody, CremeColumn, CremeSheet } from './creme-sheet';
import { PhotoPair } from './photo-pair';
import type { ScreenProps } from './placement';

export function SnacksScreen({
    boxed,
    source: { menu, values },
    title,
}: ScreenProps) {
    const left = values.creme_snacks_left_categories;
    const middle = values.creme_snacks_middle_categories;
    const right = values.creme_snacks_right_categories;

    return (
        <CremeSheet
            body={CremeBody.Snacks}
            business={menu.business}
            eyebrow={values.creme_snacks_eyebrow}
            title={title}
        >
            <CremeColumn>
                <SectionTitle
                    intro={values.creme_snacks_left_intro}
                    title={menu.title(left)}
                />
                <ItemList items={menu.items(left, boxed)} />
                <ItemBox
                    items={menu.itemsById(values.creme_snacks_box_products)}
                    title={values.creme_snacks_box_title}
                />
            </CremeColumn>
            <CremeColumn>
                <SectionTitle
                    intro={values.creme_snacks_middle_intro}
                    title={menu.title(middle)}
                />
                <ItemList items={menu.items(middle, boxed)} />
                <PhotoPair
                    items={menu.itemsById(values.creme_snacks_photos)}
                />
            </CremeColumn>
            <CremeColumn>
                <SectionTitle
                    intro={values.creme_snacks_right_intro}
                    title={menu.title(right)}
                />
                <ItemList items={menu.items(right, boxed)} />
                <Legend isFoot />
            </CremeColumn>
        </CremeSheet>
    );
}
