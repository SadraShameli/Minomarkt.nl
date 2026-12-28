import './missing.css';

import { getTranslations } from 'next-intl/server';
import * as z from 'zod';

import { ArrowLink } from '~/components/page/arrow-link';
import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { SearchOpener } from '~/features/search';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';
import { readGlobal } from '~/server/content/site';
import { Words } from '~/views/parts/block-values';

import { MissingCategories } from './missing-categories';
import { SlicedDish } from './on-demand';

const Texts = z.object({ notFoundText: Words, notFoundTitle: Words });

const PANEL =
    'missing-page overflow-x-clip grid grid-cols-[minmax(0,1fr)] grid-rows-[minmax(max-content,1fr)_auto] gap-7 pb-[85px] max-desktop:[@media(max-height:700px)]:gap-3.5 max-desktop:[@media(max-height:639px)]:gap-3 max-desktop:[@media(min-height:741px)]:min-h-0 max-desktop:[@media(min-height:741px)]:pb-panel desktop:gap-[30px] desktop:pb-32 desktop:first:pt-[132px] desktop:portrait:min-h-0 desktop:portrait:gap-10 desktop:portrait:pb-panel desktop:[@media(max-height:499px)]:gap-[100px]';

const RISES =
    'motion-safe:animate-[enter-move_0.8s_var(--ease-soft)_backwards]';

const APPEARS =
    'motion-safe:animate-[enter-appear_0.8s_var(--ease-soft)_backwards]';

export async function MissingView() {
    const [{ notFoundText, notFoundTitle }, t] = await Promise.all([
        readGlobal('error-pages', Texts),
        getTranslations('common'),
    ]);

    return (
        <Panels>
            <Panel className={PANEL} isTall tone={PanelTone.Sand}>
                <SlicedDish />
                <div className="relative z-3 grid grid-cols-[minmax(0,1fr)] gap-x-space-52-64 gap-y-space-18-22 desktop:grid-cols-[minmax(0,1fr)_minmax(0,min(480px,42%))] desktop:items-center narrow:grid-cols-2 narrow:gap-x-8 max-desktop:[@media(max-height:639px)]:gap-y-3">
                    <div className="@container [--title-inset:0px]">
                        <PageTitle beat={6} title={notFoundTitle} />
                        <p
                            className={cn(
                                'mt-3 text-balance [animation-delay:0.7s] desktop:mt-6 desktop:text-[20px] low:mt-3.5',
                                RISES,
                            )}
                        >
                            {unbroken(notFoundText)}
                        </p>
                    </div>
                    <div>
                        <SearchOpener className="motion-safe:animate-[entrance-stretch_1s_var(--ease-soft)_0.6s_backwards]" />
                        <ArrowLink
                            className={cn(
                                'mt-space-14-16 [animation-delay:1s] desktop:mt-2.5 desktop:-mb-2.5',
                                APPEARS,
                            )}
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
