import clsx from 'clsx';
import { memo, useMemo } from 'react';

import { BoardMode, useScreenBoard } from '~/scripts/menu-book-tv/board';
import { type MenuDesign, type MenuIndex } from '~/scripts/menu-book-tv/menu';
import { variantFor } from '~/scripts/menu-book-tv/variants';

export const DesignBoard = memo(function DesignBoard({
    design,
    menu,
}: {
    design: MenuDesign;
    menu: MenuIndex;
}) {
    const board = useScreenBoard();
    const screens = useMemo(
        () => variantFor(design.variant).render(menu, design),
        [design, menu],
    );
    const flat = board.view !== BoardMode.All;

    return (
        <section
            className={clsx(
                'mino-tv__variant',
                flat && 'mino-tv__variant--flat',
                !board.showsDesign(design) && 'mino-tv__variant--parked',
            )}
        >
            <h2 className="mino-tv__variant-title" hidden={flat}>
                {design.title}
            </h2>
            <div className="mino-tv__screens">{screens}</div>
        </section>
    );
});
