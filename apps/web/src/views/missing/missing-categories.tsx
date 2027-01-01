import { getTranslations } from 'next-intl/server';

import { ArrowLink } from '~/components/page/arrow-link';
import { CategoryCards } from '~/components/page/category-cards';
import { Panel } from '~/components/page/panels';
import { Photo } from '~/components/photo/photo';
import { readSearchCategories } from '~/features/search';
import { readMenus } from '~/server/content/menus';
import { readPageLinks } from '~/server/content/page-links';

const TITLE_ID = 'missing-categories';
const PHOTO_SIZES = '(max-width: 47.4375em) 52px, 76px';

const HEADING =
    'text-[clamp(32px,8.9vw,47px)] leading-[0.88] font-extrabold tracking-[-0.03em] text-balance desktop:text-[clamp(40px,5vw,72px)] large-text:text-[min(32px,13.5vw)]';

export async function MissingCategories() {
    const [cards, menus, { order }, t] = await Promise.all([
        readSearchCategories(),
        readMenus(),
        readPageLinks(),
        getTranslations('pages.missing'),
    ]);
    if (cards.length === 0 || order?.address == null) {
        return null;
    }
    const item = menus.main.find(({ link }) => link.address === order.address);

    return (
        <Panel>
            <h2 className={HEADING} id={TITLE_ID}>
                {(item?.link.text ?? '') || order.name}
            </h2>
            <div className="mt-5 mb-3.5 desktop:mt-10 desktop:mb-7">
                <CategoryCards
                    cards={cards.map(({ count, name, photo, url }) => ({
                        count,
                        photo: photo && (
                            <span className="absolute inset-0 rounded-(--photo-corner)">
                                <Photo
                                    boxShape={1}
                                    photo={{ ...photo, alternativeText: '' }}
                                    sizes={PHOTO_SIZES}
                                />
                            </span>
                        ),
                        title: name,
                        url,
                    }))}
                    item={<li />}
                    labelledBy={TITLE_ID}
                />
            </div>
            <div>
                <ArrowLink
                    link={{
                        title: (item?.overviewText.trim() ?? '') || t('seeAll'),
                        url: order.address,
                    }}
                />
            </div>
        </Panel>
    );
}
