import type { ReactNode } from 'react';

import type { MenuIndex } from '~/scripts/menu-book-tv/menu';

import { KitSheet } from '~/scripts/menu-book-tv/variants/kit';

import { CardFooter } from './CardFooter';

export function CardPage({
    aside,
    children,
    menu,
    title,
}: {
    aside: ReactNode;
    children: ReactNode;
    menu: MenuIndex;
    title: string;
}) {
    return (
        <KitSheet className="mino-tv-menucard mino-tv-menucard--page">
            <header className="mino-tv-menucard__head">
                <div className="mino-tv-menucard__heading">
                    <h1
                        className="mino-tv-menucard__title"
                        data-mino-tv-fit-title
                    >
                        {title}
                    </h1>
                </div>
                <div className="mino-tv-menucard__head-aside">{aside}</div>
            </header>
            <div className="mino-tv-menucard__columns">{children}</div>
            <CardFooter menu={menu} />
        </KitSheet>
    );
}

export function CardColumn({ children }: { children: ReactNode }) {
    return (
        <div className="mino-tv-menucard__column" data-mino-tv-fit-column>
            {children}
        </div>
    );
}

export function CardDivider() {
    return <span aria-hidden="true" className="mino-tv-menucard__divider" />;
}
