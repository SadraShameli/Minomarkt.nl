import { FormKind } from '@minomarkt/shared/values/requests';
import { useTranslations } from 'next-intl';

import { NamedDrawing } from '~/components/drawings/named-drawing';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Panel, PanelTone } from '~/components/page/panels';
import { PartMessages } from '~/components/part-messages';
import { PageAnchor } from '~/content/utilities/page-anchors';
import { RequestForm } from '~/features/requests';
import { unbroken } from '~/lib/unbroken';
import { FormWithPhone } from '~/views/parts/form-with-phone';
import { PanelText } from '~/views/parts/panel-text';
import { PanelTitle } from '~/views/parts/panel-title';

import type { RequestStep, RequestSteps } from './request-steps';

function Steps({ steps }: { readonly steps: readonly RequestStep[] }) {
    const t = useTranslations('pages.catering');

    return (
        <div className="mt-3.5 desktop:mt-5 xl:mt-0">
            <Enter
                className="mb-2 text-[22px] leading-[1.08] font-extrabold tracking-[-0.02em] desktop:text-[clamp(24px,2.2vw,32px)]"
                effect={EntranceEffect.Rise}
                render={<h3 />}
            >
                {t('steps')}
            </Enter>
            <ol>
                {steps.map(({ drawing, text }) => (
                    <Enter
                        className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-3.5 py-3 leading-[1.35] not-first:border-t-2 not-first:border-primary-800 last:pb-0 desktop:grid-cols-[84px_minmax(0,1fr)] desktop:gap-5 desktop:py-[18px] desktop:text-[20px]"
                        data-drawing-area=""
                        effect={EntranceEffect.Row}
                        key={drawing}
                        render={<li />}
                    >
                        <div data-drawing="">
                            <NamedDrawing
                                className="h-13 desktop:h-19 [&_svg]:mx-auto [&_svg]:h-full [&_svg]:w-auto [&_svg]:max-w-full"
                                name={drawing}
                            />
                        </div>
                        <span>{unbroken(text)}</span>
                    </Enter>
                ))}
            </ol>
        </div>
    );
}

export function RequestPanel({
    phone,
    privacyUrl,
    steps: { steps, text },
    title,
}: {
    readonly phone: string;
    readonly privacyUrl: string;
    readonly steps: RequestSteps;
    readonly title: string;
}) {
    const t = useTranslations('pages.catering');

    return (
        <Panel
            className="grid grid-cols-[minmax(0,1fr)] gap-space-20-24 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:grid-rows-[auto_1fr] xl:gap-x-space-59-72 xl:gap-y-space-36-44"
            data-bar-rival=""
            id={PageAnchor.CateringForm}
            tone={PanelTone.Dark}
        >
            <div>
                <PanelTitle>{title}</PanelTitle>
                <PanelText text={text} />
            </div>
            <FormWithPhone
                className="xl:col-start-2 xl:row-[1/3] xl:self-start"
                phone={phone}
            >
                <PartMessages parts={['requests']}>
                    <RequestForm
                        form={FormKind.Catering}
                        privacyUrl={privacyUrl}
                        title={title || t('action')}
                    />
                </PartMessages>
            </FormWithPhone>
            {steps.length > 0 && <Steps steps={steps} />}
        </Panel>
    );
}
