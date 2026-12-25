import clsx from 'clsx';

import type { ScreenFormat } from '~/scripts/menu-book-tv/format';
import type { MenuIndex } from '~/scripts/menu-book-tv/menu';

import { MenuLabel } from '~/scripts/menu-book-tv/menu';
import { Legend } from '~/scripts/menu-book-tv/variants/kit/legend/Legend';
import { HalalSeal } from '~/scripts/menu-book-tv/variants/kit/seal/HalalSeal';
import { KitSheet } from '~/scripts/menu-book-tv/variants/kit/sheet/KitSheet';
import { Subtitle } from '~/scripts/menu-book-tv/variants/kit/subtitle/Subtitle';

import type { OverflowPage } from './OverflowPage';

import { OverflowSectionView } from './OverflowSectionView';

export function OverflowScreen({
    format,
    menu,
    page,
    title,
}: {
    format: ScreenFormat;
    menu: MenuIndex;
    page: OverflowPage;
    title: string;
}) {
    const { business } = menu;
    const columns = Array.from(
        { length: format.overflow.columns },
        (_, index) => page.columns[index] ?? [],
    );

    return (
        <KitSheet
            className={clsx(
                'mino-tv-overflow',
                `mino-tv-overflow--${format.key}`,
            )}
        >
            <header className="mino-tv-overflow__head">
                <div className="mino-tv-overflow__heading">
                    <h1 className="mino-tv-overflow__title">{title}</h1>
                    <Subtitle
                        text={menu.labels.text(MenuLabel.OverflowSubtitle)}
                    />
                </div>
                <div className="mino-tv-overflow__brand">
                    <img
                        alt={menu.labels.text(MenuLabel.LogoAlt)}
                        className="mino-tv-overflow__logo"
                        src={menu.settings.logo}
                    />
                    <HalalSeal className="mino-tv-overflow__seal" />
                </div>
            </header>
            <div className="mino-tv-overflow__body">
                {columns.map((sections, index) => (
                    <div
                        className="mino-tv-overflow__column"
                        data-mino-tv-fit-column
                        key={index}
                    >
                        {sections.map((section) => (
                            <OverflowSectionView
                                className="mino-tv-overflow__section"
                                key={`${section.categoryId}-${section.items[0]?.id ?? 0}`}
                                section={section}
                            />
                        ))}
                    </div>
                ))}
            </div>
            <footer className="mino-tv-overflow__footer">
                <Legend />
                <span className="mino-tv-overflow__details">
                    {[business.addressLine, business.phone]
                        .filter((part) => part !== '')
                        .join(' · ')}
                </span>
            </footer>
        </KitSheet>
    );
}
