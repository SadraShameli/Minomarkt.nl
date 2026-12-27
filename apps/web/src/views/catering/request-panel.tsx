import type { FormKind } from '@minomarkt/shared/values/requests';

import { NamedDrawing } from '~/components/drawings/named-drawing';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { Panel, PanelTone } from '~/components/page/panels';
import { RequestForm } from '~/features/requests';
import { unbroken } from '~/lib/unbroken';
import { PanelText } from '~/views/parts/panel-text';
import { PanelTitle } from '~/views/parts/panel-title';

import type { RequestStep, RequestSteps } from './request-steps';

export const UNNAMED = 'Catering aanvragen';

const PHONE =
    'absolute bottom-3.5 left-1/2 -translate-x-1/2 text-primary-950 [--focus-ring:var(--color-primary-700)] desktop:bottom-8 desktop:left-9 desktop:translate-x-0 desktop:in-[:not(:has(form))]:left-1/2 desktop:in-[:not(:has(form))]:-translate-x-1/2';

export interface CateringRequest {
    readonly anchor: string | undefined;
    readonly form: Exclude<FormKind, typeof FormKind.Newsletter>;
    readonly title: string;
}

function Steps({ steps }: { readonly steps: readonly RequestStep[] }) {
    return (
        <div className="mt-3.5 desktop:mt-5 xl:mt-0">
            <Enter
                className="mb-2 text-[22px] leading-[1.08] font-extrabold tracking-[-0.02em] desktop:text-[clamp(24px,2.2vw,32px)]"
                effect={EntranceEffect.Rise}
                render={<h3 />}
            >
                Zo werkt het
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
    phoneUrl,
    privacyUrl,
    request: { anchor, form, title },
    steps: { steps, text },
}: {
    readonly phoneUrl: string | null;
    readonly privacyUrl: string;
    readonly request: CateringRequest;
    readonly steps: RequestSteps;
}) {
    return (
        <Panel
            className="grid grid-cols-[minmax(0,1fr)] gap-space-20-24 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:grid-rows-[auto_1fr] xl:gap-x-space-59-72 xl:gap-y-space-36-44"
            data-bar-rival=""
            id={anchor}
            tone={PanelTone.Dark}
        >
            <div>
                <PanelTitle>{title}</PanelTitle>
                <PanelText text={text} />
            </div>
            <Enter
                className="relative xl:col-start-2 xl:row-[1/3] xl:self-start [&_[data-slot=card]]:pb-[70px] desktop:[&_[data-slot=card]]:pb-[92px]"
                effect={EntranceEffect.Form}
            >
                <RequestForm
                    form={form}
                    privacyUrl={privacyUrl}
                    title={title || UNNAMED}
                />
                {phoneUrl && (
                    <ArrowLink
                        className={PHONE}
                        link={{ title: 'Bel ons', url: phoneUrl }}
                    />
                )}
            </Enter>
            {steps.length > 0 && <Steps steps={steps} />}
        </Panel>
    );
}
