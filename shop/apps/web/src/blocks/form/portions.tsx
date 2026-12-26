import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Photo as PhotoShape } from '@minomarkt/shared/shapes/catalogue';

import { ArrowLink, type PageLink } from '~/components/page/arrow-link';
import { Photo } from '~/components/photo/photo';
import type { RecordView } from '~/server/content';
import { readMenu } from '~/server/shop';

export interface PortionRow {
    readonly advice?: string | null;
    readonly dish?: string | null;
    readonly name: string;
}

export interface PortionsBlock {
    readonly amountsArticle?: RecordView | null;
    readonly amountsTitle?: string | null;
    readonly portions?: readonly PortionRow[] | null;
}

export interface Portion {
    readonly advice: string;
    readonly dishId: string;
    readonly name: string;
    readonly photo: PhotoShape;
}

export interface PortionsView {
    readonly article: PageLink | null;
    readonly portions: readonly Portion[];
    readonly title: string;
}

export const PORTION_PHOTO_SIZES = [
    '(max-width: 50em) calc(40vw - 23px)',
    '(max-width: 73.75em) calc(33.4vw - 37px)',
    'min(32vw - 28px, 432px)',
].join(', ');

export async function readPortions({
    amountsArticle,
    amountsTitle,
    portions: rows,
}: PortionsBlock): Promise<PortionsView | null> {
    if (!rows || rows.length === 0) {
        return null;
    }
    const menu = await readMenu();
    if (isProblem(menu)) {
        return null;
    }
    const portions = rows.flatMap(({ advice, dish: dishId, name }) => {
        const photo = menu.dishes.find(({ id }) => id === dishId)?.photo;
        return dishId && photo
            ? [{ advice: advice ?? '', dishId, name, photo }]
            : [];
    });
    return portions.length === 0
        ? null
        : {
              article: amountsArticle?.address
                  ? {
                        title: amountsArticle.name,
                        url: amountsArticle.address,
                    }
                  : null,
              portions,
              title: amountsTitle ?? '',
          };
}

export function Portions({ article, portions, title }: PortionsView) {
    return (
        <div>
            {title !== '' && (
                <h2 className="text-[calc(clamp(30px,3.3vw,48px)*var(--title-scale))] leading-none font-extrabold tracking-[-0.03em] text-balance">
                    {title}
                </h2>
            )}
            <ul className="mt-5 mb-4 grid gap-[23px] desktop:mt-8 desktop:mb-10 desktop:grid-cols-3 desktop:gap-8 narrow:gap-5">
                {portions.map(({ advice, dishId, name, photo }, index) => (
                    <li
                        className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] content-center gap-x-4 gap-y-1.5 desktop:grid-cols-1 desktop:content-start desktop:gap-3"
                        key={`${dishId}-${index}`}
                    >
                        <span className="relative row-span-2 block aspect-square self-center overflow-clip rounded-[21px] desktop:row-span-1 desktop:self-auto desktop:rounded-[36px]">
                            <Photo
                                boxShape={1}
                                photo={photo}
                                sizes={PORTION_PHOTO_SIZES}
                            />
                        </span>
                        <h3 className="self-end text-[25px] leading-none font-extrabold tracking-[-0.02em] desktop:mt-6 desktop:text-[clamp(30px,3.3vw,48px)]">
                            {name}
                        </h3>
                        {advice !== '' && (
                            <p className="text-[16px] leading-[1.38] text-pretty desktop:text-[19px] desktop:leading-[1.45]">
                                {advice}
                            </p>
                        )}
                    </li>
                ))}
            </ul>
            {article && <ArrowLink link={article} />}
        </div>
    );
}
