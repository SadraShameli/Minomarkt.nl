import type { ReactNode } from 'react';

import type { MenuIndex } from '~/scripts/menu-book-tv/menu';

import {
    CategoryGroups,
    ProductPhoto,
    Subtitle,
} from '~/scripts/menu-book-tv/variants/kit';

export function InsideColumn({
    afterFirst,
    categoryIds,
    children,
    excluded,
    subtitle,
    menu,
    title,
}: {
    afterFirst?: ReactNode;
    categoryIds: readonly number[];
    children?: ReactNode;
    excluded: ReadonlySet<number>;
    subtitle: string;
    menu: MenuIndex;
    title: string;
}) {
    const heading = title || menu.firstName(categoryIds);

    return (
        <section
            className="mino-tv-trifold__panel mino-tv-trifold__panel--inside"
            data-mino-tv-fit-own
        >
            <header className="mino-tv-trifold__inside-head">
                <div className="mino-tv-trifold__heading">
                    <h2 className="mino-tv-trifold__title">{heading}</h2>
                    <Subtitle text={subtitle} />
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
            {children}
        </section>
    );
}
