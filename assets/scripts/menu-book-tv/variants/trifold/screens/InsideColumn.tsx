import type { ReactNode } from 'react';

import type { MenuIndex } from '~/scripts/menu-book-tv/menu';

import {
    CategoryGroups,
    DrinksBox,
    Eyebrow,
    ProductPhoto,
} from '~/scripts/menu-book-tv/variants/kit';

export function InsideColumn({
    afterFirst,
    categoryIds,
    children,
    excluded,
    eyebrow,
    menu,
    shortLists = [],
    title,
}: {
    afterFirst?: ReactNode;
    categoryIds: readonly number[];
    children?: ReactNode;
    excluded: ReadonlySet<number>;
    eyebrow: string;
    menu: MenuIndex;
    shortLists?: readonly number[];
    title: string;
}) {
    const heading = title || menu.firstName(categoryIds);

    return (
        <section
            className="mino-tv-trifold__panel mino-tv-trifold__panel--inside"
            data-mino-tv-fit-column
        >
            <header className="mino-tv-trifold__inside-head">
                <div className="mino-tv-trifold__heading">
                    <Eyebrow text={eyebrow} />
                    <h2 className="mino-tv-trifold__title">{heading}</h2>
                </div>
                <ProductPhoto
                    className="mino-tv-trifold__badge-photo"
                    item={menu.firstWithImage(categoryIds)}
                />
            </header>
            <CategoryGroups
                afterFirst={afterFirst}
                categoryIds={categoryIds}
                excluded={excluded}
                hiddenLabel={heading}
                menu={menu}
            />
            {shortLists.map((id) => (
                <DrinksBox
                    items={menu.items([id], excluded)}
                    key={id}
                    title={menu.firstName([id])}
                />
            ))}
            {children}
        </section>
    );
}
