import type { ReactNode } from 'react';

import clsx from 'clsx';

import type { MenuIndex, MenuItem } from '~/scripts/menu-book-tv/menu';

import { MenuLabel } from '~/scripts/menu-book-tv/menu';
import {
    BoardFooter,
    ProductPhoto,
    HalalSeal,
    KitSheet,
    Subtitle,
} from '~/scripts/menu-book-tv/variants/kit';

export enum CremeBody {
    Feature = 'feature',
    Split = 'split',
    Grill = 'grill',
    Snacks = 'snacks',
    Columns = 'columns',
}

export function CremeScreen({
    body,
    children,
    compact = false,
    subtitle,
    menu,
    photo,
    title,
}: {
    body: CremeBody;
    children: ReactNode;
    compact?: boolean;
    subtitle: string;
    menu: MenuIndex;
    photo?: MenuItem | null;
    title: string;
}) {
    const hero = photo !== undefined;

    return (
        <KitSheet className="mino-tv-creme">
            <div className="mino-tv-creme__inner">
                <header
                    className={clsx(
                        'mino-tv-creme__header',
                        hero && 'mino-tv-creme__header--hero',
                        compact && 'mino-tv-creme__header--compact',
                    )}
                >
                    <div className="mino-tv-creme__heading">
                        <h1
                            className="mino-tv-creme__title"
                            data-mino-tv-fit-title
                        >
                            {title}
                        </h1>
                        <Subtitle text={subtitle} />
                    </div>
                    <div className="mino-tv-creme__brand">
                        {hero && (
                            <>
                                <ProductPhoto
                                    className="mino-tv-creme__photo--hero"
                                    item={photo}
                                />
                                <span
                                    aria-hidden="true"
                                    className="mino-tv-creme__divider"
                                />
                            </>
                        )}
                        <img
                            alt={menu.labels.text(MenuLabel.LogoAlt)}
                            className="mino-tv-creme__logo"
                            src={menu.settings.logo}
                        />
                        <HalalSeal
                            className={clsx(
                                'mino-tv-creme__seal',
                                hero && 'mino-tv-creme__seal--hero',
                            )}
                        />
                    </div>
                </header>
                <div
                    className={clsx(
                        'mino-tv-creme__body',
                        `mino-tv-creme__body--${body}`,
                    )}
                >
                    {children}
                </div>
            </div>
            <BoardFooter
                className="mino-tv-creme__footer"
                settings={menu.settings}
            />
        </KitSheet>
    );
}
