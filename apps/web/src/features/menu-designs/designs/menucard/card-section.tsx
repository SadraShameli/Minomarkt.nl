import type { Id } from '@minomarkt/shared/shapes/basics';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import {
    ItemList,
    SectionTitle,
    SizeHeader,
} from '~/features/menu-designs/kit/items/index';
import { sizeGroups } from '~/features/menu-designs/menu/menu-item';

import { CardDivider } from './card-page';
import type { CardSection } from './flow-columns';

function SectionHead({ children }: { readonly children: ReactNode }) {
    return (
        <div className="border-kit-accent mb-[3px] border-b-2 pb-[4px]">
            {children}
        </div>
    );
}

interface CardSectionsProps {
    readonly describedCategories: readonly Id[];
    readonly sections: readonly CardSection[];
}

export function CardSections({
    describedCategories,
    sections,
}: CardSectionsProps) {
    const t = useTranslations('menuSheets');

    return sections.map(({ category, isContinued = false, items }) => {
        const { description, id, name } = category;
        const [first, ...others] = sizeGroups(items);
        const hasIntro =
            !isContinued &&
            description !== '' &&
            describedCategories.includes(id);

        return (
            <section className="flex flex-col" key={id}>
                <SectionHead>
                    <SizeHeader columns={first?.columns ?? []}>
                        {isContinued ? (
                            <span className="text-kit-quiet text-[12px] font-bold whitespace-nowrap">
                                {t('continued', { title: name })}
                            </span>
                        ) : (
                            <SectionTitle staysOnLine title={name} />
                        )}
                    </SizeHeader>
                </SectionHead>
                {hasIntro && (
                    <p className="text-kit-quiet mt-[3px] mb-[4px] text-[length:calc(12px*var(--kit-fit,1))] leading-[1.35] font-medium">
                        {description}
                    </p>
                )}
                {first && (
                    <ItemList columns={first.columns} items={first.items} />
                )}
                {others.map(({ columns, items: grouped }) => (
                    <div
                        className="mt-[calc(6px*var(--kit-fit,1))]"
                        key={columns.join('|')}
                    >
                        {columns.length > 0 && (
                            <SizeHeader columns={columns} hasLine />
                        )}
                        <ItemList columns={columns} items={grouped} />
                    </div>
                ))}
            </section>
        );
    });
}

export function SplitSections({
    sections,
}: Pick<CardSectionsProps, 'sections'>) {
    return sections.map(({ category: { id, name }, items }) => {
        const half = Math.ceil(items.length / 2);

        return (
            <section className="flex flex-col" key={id}>
                <SectionHead>
                    <SectionTitle staysOnLine title={name} />
                </SectionHead>
                <div className="grid grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] gap-x-[7px]">
                    <ItemList items={items.slice(0, half)} />
                    <CardDivider />
                    <ItemList items={items.slice(half)} />
                </div>
            </section>
        );
    });
}
