import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { Panel, PanelTone } from '~/components/page/panels';
import { Photo } from '~/components/photo/photo';
import { unbroken } from '~/lib/unbroken';
import { PanelTitle } from '~/views/parts/panel-title';

import { UnderDome } from './dome';
import type { PortionsView } from './read-portions';

const PHOTO_SIZES = [
    '(max-width: 50em) calc(40vw - 23px)',
    '(max-width: 73.75em) calc(33.4vw - 37px)',
    'min(32vw - 28px, 432px)',
].join(', ');

export function Amounts({ article, portions, title }: PortionsView) {
    return (
        <Panel tone={PanelTone.Terra}>
            <PanelTitle>{title}</PanelTitle>
            <ul className="mt-5 mb-4 grid gap-[23px] desktop:mt-14 desktop:mb-10 desktop:grid-cols-3 desktop:gap-8 narrow:gap-5">
                {portions.map(({ advice, dishId, name, photo }, place) => (
                    <li
                        className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] content-center gap-x-4 gap-y-1.5 desktop:grid-cols-[minmax(0,1fr)] desktop:content-start desktop:gap-3"
                        key={`${dishId}-${place}`}
                    >
                        <UnderDome
                            className="row-span-2 self-center desktop:row-auto desktop:self-auto"
                            place={place}
                        >
                            <Photo
                                boxShape={1}
                                photo={photo}
                                sizes={PHOTO_SIZES}
                            />
                        </UnderDome>
                        <Enter
                            className="self-end text-[25px] leading-none font-extrabold tracking-[-0.02em] desktop:mt-6 desktop:text-[clamp(30px,3.3vw,48px)]"
                            effect={EntranceEffect.Rise}
                            render={<h3 />}
                        >
                            {unbroken(name)}
                        </Enter>
                        {advice !== '' && (
                            <Enter
                                className="text-[16px] leading-[1.38] text-pretty desktop:text-[19px] desktop:leading-[1.45]"
                                effect={EntranceEffect.Rise}
                                render={<p />}
                            >
                                {unbroken(advice)}
                            </Enter>
                        )}
                    </li>
                ))}
            </ul>
            {article && (
                <Enter effect={EntranceEffect.Rise}>
                    <ArrowLink
                        className="max-desktop:inline-block max-desktop:leading-[1.35] max-desktop:[&>svg]:ml-[0.4em] max-desktop:[&>svg]:inline-block max-desktop:[&>svg]:align-[-0.12em]"
                        link={article}
                    />
                </Enter>
            )}
        </Panel>
    );
}
