import type { Id } from '@minomarkt/shared/shapes/basics';

import { DrinksBox } from '~/features/menu-designs/kit/drinks';
import { GroupedItems, Legend, SectionTitle } from '~/features/menu-designs/kit/items/index';
import { FillingPhoto } from '~/features/menu-designs/kit/photos';
import type { MenuItem } from '~/features/menu-designs/menu/menu-item';
import {
    CremeBody,
    CremeColumn,
    CremeSheet,
    SECTIONS,
} from './creme-sheet';
import type { ScreenProps, Trio } from './placement';

interface TrioScreenProps extends ScreenProps {
    readonly trio: Trio;
}

export function TrioScreen({
    boxed,
    source: { menu, values },
    title,
    trio: { columns, eyebrow },
}: TrioScreenProps) {
    const drinks = new Set(values.creme_drinks_categories);
    const filled = columns
        .map((categoryIds) =>
            categoryIds.filter((id) => menu.items([id], boxed).length > 0),
        )
        .filter((categoryIds) => categoryIds.length > 0);
    const withoutDrinks = (categoryIds: readonly Id[]): Id[] =>
        categoryIds.filter((id) => !drinks.has(id));
    const shown = new Set<Id>();
    const photos = filled.map((categoryIds): MenuItem | null => {
        const own = withoutDrinks(categoryIds);
        const photo =
            own.length > 0
                ? menu.photoBelow(own, shown)
                : menu.firstWithImage(filled.flatMap(withoutDrinks), shown);
        if (photo !== null) {
            shown.add(photo.id);
        }
        return photo;
    });

    return (
        <CremeSheet
            body={CremeBody.Columns}
            business={menu.business}
            eyebrow={eyebrow}
            title={title}
        >
            {filled.map((categoryIds, place) => (
                <CremeColumn className={SECTIONS} key={categoryIds.join('|')}>
                    {categoryIds.map((id) => {
                        const items = menu.items([id], boxed);
                        const name = menu.title([id]);
                        return drinks.has(id) ? (
                            <DrinksBox
                                className="mt-0"
                                items={items}
                                key={id}
                                title={name}
                            />
                        ) : (
                            <div className="flex flex-col" key={id}>
                                <SectionTitle title={name} />
                                <GroupedItems items={items} />
                            </div>
                        );
                    })}
                    <FillingPhoto item={photos[place] ?? null} />
                    {place === filled.length - 1 && <Legend isFoot />}
                </CremeColumn>
            ))}
        </CremeSheet>
    );
}
