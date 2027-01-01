import './missing.css';

import { getTranslations } from 'next-intl/server';
import * as z from 'zod';

import { MissingPizza } from '~/components/drawings/missing-pizza';
import { ArrowLink } from '~/components/page/arrow-link';
import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { SearchOpener } from '~/features/search';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { readGlobal } from '~/server/content/site';
import { Words } from '~/views/parts/block-values';

import { MissingCategories } from './missing-categories';

const Texts = z.object({ notFoundText: Words, notFoundTitle: Words });

const PANEL =
    'missing-page overflow-x-clip grid grid-cols-[minmax(0,1fr)] grid-rows-[minmax(max-content,1fr)_auto] gap-7 pb-[85px] max-desktop:[@media(max-height:700px)]:gap-3.5 max-desktop:[@media(max-height:639px)]:gap-3 max-desktop:[@media(min-height:741px)]:min-h-0 max-desktop:[@media(min-height:741px)]:pb-panel desktop:gap-[30px] desktop:pb-32 desktop:first:pt-[132px] desktop:portrait:min-h-0 desktop:portrait:gap-10 desktop:portrait:pb-panel desktop:[@media(max-height:499px)]:gap-[100px]';

const DIGIT = 'w-[0.5964em] text-center leading-(--missing-dish)';

export async function MissingView() {
    const [{ notFoundText, notFoundTitle }, t] = await Promise.all([
        readGlobal('error-pages', Texts),
        getTranslations('common'),
    ]);

    return (
        <Panels>
            <Panel className={PANEL} isTall tone={PanelTone.Sand}>
                <div
                    aria-hidden
                    className="flex h-(--missing-dish) items-center justify-center gap-0.5 self-center text-[length:var(--missing-digit)] leading-none font-extrabold select-none max-desktop:-mx-4 desktop:-translate-x-[0.006em] desktop:gap-[calc(var(--missing-digit)*0.035)]"
                >
                    <span className={DIGIT}>4</span>
                    <MissingPizza className="size-(--missing-dish)" />
                    <span className={DIGIT}>4</span>
                </div>
                <div className="relative z-3 grid grid-cols-[minmax(0,1fr)] gap-space-18-22 max-desktop:[@media(max-height:639px)]:gap-3">
                    <div className="@container [--title-inset:0px]">
                        <PageTitle title={notFoundTitle} />
                        <p className="mt-3 text-balance desktop:mt-6 desktop:text-[20px] low:mt-3.5">
                            {unbroken(notFoundText)}
                        </p>
                    </div>
                    <div>
                        <SearchOpener className="min-[501px]:w-[380px]" />
                        <ArrowLink
                            className="mt-space-14-16 desktop:mt-2.5 desktop:-mb-2.5"
                            link={{
                                title: t('toHome'),
                                url: routes.home,
                            }}
                        />
                    </div>
                </div>
            </Panel>
            <MissingCategories />
        </Panels>
    );
}
