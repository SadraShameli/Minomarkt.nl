import type { CSSProperties } from 'react';

import clsx from 'clsx';

import type { MenuSection, MenuSettings } from '~/scripts/menu-book-tv/types';

import { BoardTheme, useBoardTheme } from '~/scripts/menu-book-tv/board';
import { ScreenFormat } from '~/scripts/menu-book-tv/format';
import { BoardFooter, Legend } from '~/scripts/menu-book-tv/variants/kit';

import type { ClassicConfig } from './ClassicConfig';
import type { PlacedBlock } from './layout';

import { BlockView } from './CategoryCard';
import { columnHeight } from './layout';

export function Screen({
    columns,
    config,
    scale,
    sections,
    settings,
}: {
    columns: PlacedBlock[][];
    config: ClassicConfig;
    scale: number;
    sections: MenuSection[];
    settings: MenuSettings;
}) {
    const colHeight = columnHeight(false);
    const { backgroundImage } = config;
    const dark = useBoardTheme() === BoardTheme.Dark;

    return (
        <div
            className={clsx('mino-tv__screen', dark && 'mino-tv__screen--dark')}
            style={
                {
                    width: ScreenFormat.Tv.width,
                    height: ScreenFormat.Tv.height,
                    backgroundImage: backgroundImage
                        ? `url("${backgroundImage.url}")`
                        : undefined,
                    '--mino-tv-scale': scale,
                } as CSSProperties
            }
        >
            <div className="mino-tv__columns">
                {columns.map((placed, columnIndex) => (
                    <div
                        className="mino-tv__column"
                        key={columnIndex}
                        style={{ height: colHeight }}
                    >
                        {placed.map((item, blockIndex) => (
                            <BlockView
                                block={item.block}
                                config={config}
                                key={blockIndex}
                                sections={sections}
                                style={{ marginTop: item.marginTop }}
                            />
                        ))}
                    </div>
                ))}
            </div>
            <BoardFooter settings={settings}>
                <Legend />
            </BoardFooter>
        </div>
    );
}
