import type { MenuIndex, MenuItem } from '~/scripts/menu-book-tv/menu';
import type { CremeConfig } from '~/scripts/menu-book-tv/variants/creme/CremeConfig';
import type { OverflowSection } from '~/scripts/menu-book-tv/variants/kit/overflow/OverflowSection';

import { ScreenFormat } from '~/scripts/menu-book-tv/format';
import {
    CremeBody,
    CremeScreen,
} from '~/scripts/menu-book-tv/variants/creme/components/CremeScreen';
import { CremeText } from '~/scripts/menu-book-tv/variants/creme/CremeField';
import {
    Legend,
    OverflowSectionView,
    PhotoCaption,
    ProductPhoto,
} from '~/scripts/menu-book-tv/variants/kit';

export function ExtraScreen({
    columns,
    config,
    menu,
    photo,
    title,
}: {
    columns: readonly (readonly OverflowSection[])[];
    config: CremeConfig;
    menu: MenuIndex;
    photo: MenuItem | null;
    title: string;
}) {
    const filler = photo && (
        <div className="mino-tv-creme__filler">
            <ProductPhoto
                caption
                captionStyle={PhotoCaption.Tag}
                className="mino-tv-creme__filler-photo"
                item={photo}
                rounded
            />
        </div>
    );
    const photoColumn = columns.length < ScreenFormat.Tv.overflow.columns;

    return (
        <CremeScreen
            body={CremeBody.Columns}
            eyebrow={config.text(CremeText.ExtraEyebrow)}
            menu={menu}
            title={title}
        >
            {columns.map((sections, index) => (
                <div
                    className="mino-tv-creme__column mino-tv-creme__column--sections"
                    data-mino-tv-fit-column
                    key={index}
                >
                    {sections.map((section) => (
                        <OverflowSectionView
                            className="mino-tv-creme__section"
                            key={`${section.categoryId}-${section.items[0]?.id ?? 0}`}
                            section={section}
                        />
                    ))}
                    {index === columns.length - 1 && (
                        <>
                            {!photoColumn && filler}
                            <Legend footer />
                        </>
                    )}
                </div>
            ))}
            {photoColumn && filler && (
                <div className="mino-tv-creme__column">{filler}</div>
            )}
        </CremeScreen>
    );
}
