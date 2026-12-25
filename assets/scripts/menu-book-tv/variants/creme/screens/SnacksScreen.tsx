import type { CremeScreenProps } from '~/scripts/menu-book-tv/variants/creme/CremeScreenProps';

import {
    CremeBody,
    CremeScreen,
} from '~/scripts/menu-book-tv/variants/creme/components/CremeScreen';
import {
    PhotoPair,
    PhotoPairLayout,
} from '~/scripts/menu-book-tv/variants/creme/components/PhotoPair';
import {
    CremeList,
    CremeText,
} from '~/scripts/menu-book-tv/variants/creme/CremeField';
import {
    TintBox,
    TintBoxLayout,
    ItemList,
    Legend,
    SectionTitle,
} from '~/scripts/menu-book-tv/variants/kit';

export function SnacksScreen({ config, menu, title }: CremeScreenProps) {
    const left = config.list(CremeList.SnacksLeftCategories);
    const middle = config.list(CremeList.SnacksMiddleCategories);
    const right = config.list(CremeList.SnacksRightCategories);
    const [firstPhoto = null, secondPhoto = null] = menu.itemsById(
        config.list(CremeList.SnacksPhotos),
    );

    return (
        <CremeScreen
            body={CremeBody.Snacks}
            subtitle={config.text(CremeText.SnacksEyebrow)}
            menu={menu}
            title={title}
        >
            <section className="mino-tv-creme__column" data-mino-tv-fit-column>
                <SectionTitle
                    intro={config.text(CremeText.SnacksLeftIntro)}
                    title={menu.title(left)}
                />
                <ItemList items={menu.items(left, config.boxedProducts)} />
                <TintBox
                    layout={TintBoxLayout.Sized}
                    items={menu.itemsById(
                        config.list(CremeList.SnacksBoxProducts),
                    )}
                    title={config.text(CremeText.SnacksBoxTitle)}
                />
            </section>
            <section className="mino-tv-creme__column" data-mino-tv-fit-column>
                <SectionTitle
                    intro={config.text(CremeText.SnacksMiddleIntro)}
                    title={menu.title(middle)}
                />
                <ItemList items={menu.items(middle, config.boxedProducts)} />
                <PhotoPair
                    first={firstPhoto}
                    layout={PhotoPairLayout.Even}
                    second={secondPhoto}
                />
            </section>
            <section className="mino-tv-creme__column" data-mino-tv-fit-column>
                <SectionTitle
                    intro={config.text(CremeText.SnacksRightIntro)}
                    title={menu.title(right)}
                />
                <ItemList items={menu.items(right, config.boxedProducts)} />
                <Legend footer />
            </section>
        </CremeScreen>
    );
}
