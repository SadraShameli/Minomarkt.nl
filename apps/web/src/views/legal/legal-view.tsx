import { NamedDrawing } from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ButtonLink } from '~/components/page/button-link';
import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { Trail } from '~/components/page/trail';
import { PageLink } from '~/content/utilities/page-link-list';
import { ConsentOpener } from '~/features/consent';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';
import { readPageLinks } from '~/server/content';
import { Contents } from '~/views/parts/contents';
import { markSections } from '~/views/parts/headings';
import { ReadingLine } from '~/views/parts/reading-line';
import { READING_TEXT_MARK } from '~/views/parts/reading-mark';
import { CONTENTS_LAYOUT } from '~/views/plain/plain-view';
import type { ViewProps } from '~/views/types';

import {
    CONSENT_ANCHOR,
    consentPlace,
    splitIntroduction,
} from './legal-document';
import { LegalText } from './legal-text';

const [TRAIL_BEAT, TITLE_BEAT, TEXT_BEAT, BUTTON_BEAT] = beatsOf([
    EntranceEffect.Lead,
    EntranceEffect.Heading,
    EntranceEffect.Lead,
    EntranceEffect.Lead,
]);

const PAPER = 'print:m-0 print:block print:bg-transparent print:p-0 print:pb-6';

const OPENING =
    'grid grid-cols-[minmax(0,1fr)_auto] gap-x-[11px] pb-[30px] desktop:items-end desktop:gap-x-12 desktop:pb-18 print:first:pt-0';

const DRAWING =
    'pointer-events-none row-start-4 col-start-2 -mb-[60px] h-24 self-end max-[375px]:h-[74px] desktop:col-start-auto desktop:row-start-auto desktop:-mb-[124px] desktop:h-[clamp(190px,21vw,300px)] print:hidden [&_svg]:h-full [&_svg]:w-auto [&_svg]:overflow-visible [&_svg]:drop-shadow-[0_10px_9px] [&_svg]:drop-shadow-primary-950/26';

async function consentAddress(ownPlace: string | null): Promise<string | null> {
    if (ownPlace !== null) {
        return `#${ownPlace}`;
    }
    const links = await readPageLinks();
    const address = links[PageLink.Cookies]?.address;
    return address ? `${address}#${CONSENT_ANCHOR}` : null;
}

export async function LegalView({ page, searchParams }: ViewProps) {
    const { introduction, text } = splitIntroduction(page.text);
    const { sections, ...marked } = markSections({ ...page, text });
    const shown = { ...page, ...marked };
    const ownPlace = consentPlace(shown);
    const address = await consentAddress(ownPlace);

    return (
        <>
            <Panels>
                <Panel
                    className={cn(OPENING, PAPER)}
                    data-drawing-area=""
                    tone={PanelTone.Sand}
                >
                    <div className="contents desktop:block print:block">
                        <Trail
                            beat={TRAIL_BEAT}
                            className="max-desktop:col-span-full"
                            links={[
                                { title: 'Home', url: '/' },
                                { title: page.title },
                            ]}
                        />
                        <PageTitle
                            beat={TITLE_BEAT}
                            className="col-span-full"
                            effect={EntranceEffect.Heading}
                            title={page.title}
                        />
                        {introduction !== '' && (
                            <Enter
                                beat={TEXT_BEAT}
                                className="mt-3 max-w-[44ch] self-start text-[16px] max-desktop:col-span-full max-desktop:max-w-none desktop:mt-6 desktop:text-[20px] smallest:mt-[11px] smallest:leading-[1.35]"
                                effect={EntranceEffect.Lead}
                                render={<p />}
                            >
                                {unbroken(introduction)}
                            </Enter>
                        )}
                        {address !== null && (
                            <Enter
                                beat={BUTTON_BEAT}
                                effect={EntranceEffect.Lead}
                                render={
                                    <ButtonLink
                                        className="col-start-1 row-start-4 mt-4 justify-self-start max-[375px]:px-4 desktop:mt-6 print:hidden smallest:mt-3"
                                        href={address}
                                        variant="dark"
                                    />
                                }
                            >
                                Beheer toestemming
                            </Enter>
                        )}
                    </div>
                    <Enter
                        aria-hidden
                        beat={0}
                        className={cn(
                            DRAWING,
                            address !== null &&
                                'max-desktop:mt-3.5 max-desktop:-mb-12',
                        )}
                        effect={EntranceEffect.Drawing}
                    >
                        <NamedDrawing
                            className="h-full"
                            name={
                                ownPlace === null
                                    ? DrawingName.Lock
                                    : DrawingName.Cookie
                            }
                        />
                    </Enter>
                </Panel>
                <Panel
                    className={cn(
                        'pt-[calc(36px+var(--radius-panel))] desktop:pt-[calc(104px+var(--radius-panel))]',
                        sections.length > 0 && CONTENTS_LAYOUT,
                        PAPER,
                    )}
                >
                    <Contents sections={sections} />
                    <div
                        className="min-w-0 wrap-break-word max-desktop:mt-[26px] print:[&_thead_th]:bg-transparent! print:[&_thead_th]:text-primary-950!"
                        {...{ [READING_TEXT_MARK]: '' }}
                    >
                        <LegalText page={shown} searchParams={searchParams} />
                    </div>
                    <ConsentOpener />
                </Panel>
            </Panels>
            <ReadingLine />
        </>
    );
}
