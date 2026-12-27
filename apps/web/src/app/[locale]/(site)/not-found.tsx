import { useTranslations } from 'next-intl';

import { ArrowLink } from '~/components/page/arrow-link';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { routes } from '~/lib/routes';

export default function NotFound() {
    const common = useTranslations('common');
    const t = useTranslations('pages.missing');

    return (
        <main>
            <Panels>
                <Panel isTall tone={PanelTone.Sand}>
                    <h1 className="text-40-48 leading-none font-extrabold tracking-[-0.03em]">
                        {t('title')}
                    </h1>
                    <p className="mt-space-14-16 max-w-[34em]">
                        {t('text')}
                    </p>
                    <ArrowLink
                        className="mt-space-14-16"
                        link={{
                            title: common('toHome'),
                            url: routes.home,
                        }}
                    />
                </Panel>
            </Panels>
        </main>
    );
}
