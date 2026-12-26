import { RevealMovement } from '~/components/motion/details';
import { Reveal, RevealPart } from '~/components/motion/reveal';
import { ArrowLink } from '~/components/page/arrow-link';
import { CategoryCards } from '~/components/page/category-cards';
import { Panel } from '~/components/page/panels';
import { Words } from '~/components/page/words';
import { Photo } from '~/components/photo/photo';
import { readSearchCategories } from '~/features/search';
import { readMenus, readPageLinks } from '~/server/content';

const TITLE_ID = 'missing-categories';
const USUAL_OVERVIEW = 'Bekijk alles';
const PHOTO_SIZES = '(max-width: 47.4375em) 52px, 76px';

const HEADING =
    'text-[clamp(32px,8.9vw,47px)] leading-[0.88] font-extrabold tracking-[-0.03em] text-balance desktop:text-[clamp(40px,5vw,72px)] large-text:text-[min(32px,14vw)]';

export async function MissingCategories() {
    const [cards, menus, { order }] = await Promise.all([
        readSearchCategories(),
        readMenus(),
        readPageLinks(),
    ]);
    if (cards.length === 0 || order?.address == null) {
        return null;
    }
    const item = menus.main.find(
        ({ link }) => link.address === order.address,
    );

    return (
        <Panel>
            <Reveal
                className={HEADING}
                id={TITLE_ID}
                render={<h2 />}
            >
                <Words>{item?.link.text || order.name}</Words>
            </Reveal>
            <div className="mt-5 mb-3.5 desktop:mt-10 desktop:mb-7">
                <CategoryCards
                    cards={cards.map(({ count, name, photo, url }) => ({
                        count,
                        photo: photo && (
                            <RevealPart
                                className="absolute inset-0"
                                movement={RevealMovement.Aperture}
                                render={<span />}
                                time={1000}
                                wait={150}
                            >
                                <Photo
                                    boxShape={1}
                                    photo={{ ...photo, alternativeText: '' }}
                                    sizes={PHOTO_SIZES}
                                />
                            </RevealPart>
                        ),
                        title: name,
                        url,
                    }))}
                    item={
                        <Reveal
                            className="[&:nth-child(3n)]:[--reveal-wait:200ms]! [&:nth-child(3n+2)]:[--reveal-wait:100ms]!"
                            moving={{
                                movement: RevealMovement.Climb,
                                time: 900,
                            }}
                            render={<li />}
                        />
                    }
                    labelledBy={TITLE_ID}
                />
            </div>
            <Reveal
                moving={{
                    movement: RevealMovement.Rise,
                    time: 800,
                    wait: 100,
                }}
            >
                <ArrowLink
                    link={{
                        title: item?.overviewText.trim() || USUAL_OVERVIEW,
                        url: order.address,
                    }}
                />
            </Reveal>
        </Panel>
    );
}
