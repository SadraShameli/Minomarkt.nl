import { useTranslations } from 'next-intl';

import { DrinksBox } from '~/features/menu-designs/kit/drinks';
import { GroupedItems, SectionTitle } from '~/features/menu-designs/kit/items';

import type { ExtraColumn } from './pack-columns';

interface ExtraSectionsProps {
    readonly column: ExtraColumn;
    readonly drinksClassName?: string;
}

export function ExtraSections({ column, drinksClassName }: ExtraSectionsProps) {
    const t = useTranslations('menuSheets');

    return column.map(({ categoryId, isContinued, isDrinks, items, title }) =>
        isDrinks ? (
            <DrinksBox
                className={drinksClassName}
                items={items}
                key={categoryId}
                title={title}
            />
        ) : (
            <div className="flex flex-col" key={categoryId}>
                <SectionTitle
                    title={
                        isContinued ? t('continued', { title }) : title
                    }
                />
                <GroupedItems items={items} />
            </div>
        ),
    );
}
