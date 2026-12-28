import {
    CategoryGroups,
    Facts,
    Legend,
} from '~/features/menu-designs/kit/items/index';
import { FillingPhoto } from '~/features/menu-designs/kit/photos';
import { KnownGroup } from '~/features/menu-designs/menu/fact';

import { CremeBody, CremeColumn, CremeSheet } from './creme-sheet';
import type { ScreenProps } from './placement';
import { rowsOfKind, spreadKinds } from './spread-kinds';

const MOST_COLUMNS = 3;

export function PizzaScreen({
    boxed,
    source: { menu, values },
    title,
}: ScreenProps) {
    const categoryIds = values.creme_classic_categories;
    const columns = spreadKinds(
        menu.categoriesById(categoryIds).map(({ id }) => ({
            id,
            rows: rowsOfKind(menu.items([id], boxed)),
        })),
        MOST_COLUMNS,
    );
    const photo = menu.firstWithImage(categoryIds);
    const shown = new Set(photo === null ? [] : [photo.id]);

    return (
        <CremeSheet
            body={CremeBody.Columns}
            business={menu.business}
            eyebrow={values.creme_classic_eyebrow}
            isCompact
            photo={photo}
            title={title}
        >
            {columns.map((kindIds, place) => (
                <CremeColumn key={kindIds.join('|')}>
                    <div className="flex h-[calc(44*var(--kit-fit-unit))] flex-none items-center">
                        {place === 0 && <Legend />}
                        {place > 0 && place === columns.length - 1 && (
                            <Facts
                                facts={menu.facts(categoryIds, [
                                    KnownGroup.Style,
                                ])}
                                isInline
                            />
                        )}
                    </div>
                    <CategoryGroups
                        categoryIds={kindIds}
                        excluded={boxed}
                        isLarge
                        menu={menu}
                    />
                    <FillingPhoto item={menu.photoBelow(kindIds, shown)} />
                </CremeColumn>
            ))}
        </CremeSheet>
    );
}
