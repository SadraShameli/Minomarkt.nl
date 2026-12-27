import { ExclamationMark, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '~/components/ui/button';

import {
    keepPresses,
    MISSING_PART_ID,
    PRESSES_READY,
    type PressSettings,
    TYPED_FIELD,
} from './keep-presses';
import { PressesReady } from './presses-ready';

const SETTINGS: PressSettings = {
    missingPartId: MISSING_PART_ID,
    readyEvent: PRESSES_READY,
    typedField: TYPED_FIELD,
};

export function EarlyPresses({ nonce }: { nonce?: string | undefined }) {
    return (
        <script
            dangerouslySetInnerHTML={{
                __html: `(${keepPresses.toString()})(${JSON.stringify(SETTINGS)})`,
            }}
            nonce={nonce}
        />
    );
}

export function EarlyPressesAnswer() {
    const t = useTranslations();

    return (
        <>
            <div
                className="fixed end-4 bottom-24 z-50 flex min-h-size-66-76 w-[min(25rem,100vw-32px)] items-center gap-[9px] rounded-corner-24-28 bg-white py-space-11-12 ps-[11px] pe-2 text-16-18 leading-tight font-bold text-primary-950 shadow-card-pile inset-ring-3 inset-ring-primary-700 desktop:end-6 desktop:gap-space-12-14 desktop:ps-space-12-14 print:hidden"
                hidden
                id={MISSING_PART_ID}
                role="alert"
            >
                <span className="grid size-10 shrink-0 place-items-center rounded-pill bg-primary-700 text-white [&>svg]:size-size-20-22 [&>svg]:[stroke-width:2.8]">
                    <ExclamationMark />
                </span>
                <div className="min-w-0 flex-1">
                    <p>{t('faults.missingPart')}</p>
                    <p data-lost="" hidden>
                        {t('faults.typedIsLost')}
                    </p>
                    <Button
                        className="-mt-1 -mb-space-9-10 text-[15px] desktop:text-[17px]"
                        data-reload=""
                        size="link"
                        variant="link"
                    >
                        <span className="link-line">{t('faults.reload')}</span>
                    </Button>
                </div>
                <Button
                    aria-label={t('frame.close')}
                    data-close=""
                    size="icon-xs"
                    variant="ghost"
                >
                    <X />
                </Button>
            </div>
            <PressesReady />
        </>
    );
}
