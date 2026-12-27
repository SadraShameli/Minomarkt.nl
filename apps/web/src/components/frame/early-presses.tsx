import { Icon, IconName } from '~/components/icons';
import { Button } from '~/components/ui/button';

import {
    keepPresses,
    MISSING_PART_ID,
    PRESSES_READY,
    type PressSettings,
} from './keep-presses';
import { PressesReady } from './presses-ready';

const SETTINGS: PressSettings = {
    missingPartId: MISSING_PART_ID,
    readyEvent: PRESSES_READY,
};

export function EarlyPresses({ nonce }: { nonce?: string }) {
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
    return (
        <>
            <div
                className="fixed right-4 bottom-24 z-50 flex min-h-size-66-76 w-[min(25rem,100vw-32px)] items-center gap-[9px] rounded-corner-24-28 bg-white py-space-11-12 pr-2 pl-[11px] text-16-18 leading-tight font-bold text-primary-950 shadow-card-pile inset-ring-3 inset-ring-primary-700 desktop:right-6 desktop:gap-space-12-14 desktop:pl-space-12-14 print:hidden"
                hidden
                id={MISSING_PART_ID}
                role="alert"
            >
                <span className="grid size-10 shrink-0 place-items-center rounded-pill bg-primary-700 text-white [&>svg]:size-size-20-22 [&>svg]:[stroke-width:2.8]">
                    <Icon name={IconName.Alert} />
                </span>
                <div className="min-w-0 flex-1">
                    <p>Dit onderdeel kon niet worden geladen.</p>
                    <Button
                        className="-mt-1 -mb-space-9-10 text-[15px] desktop:text-[17px]"
                        data-reload=""
                        size="link"
                        variant="link"
                    >
                        <span className="link-line">Pagina vernieuwen</span>
                    </Button>
                </div>
                <Button
                    aria-label="Sluiten"
                    data-close=""
                    size="icon-xs"
                    variant="ghost"
                >
                    <Icon name={IconName.Close} />
                </Button>
            </div>
            <PressesReady />
        </>
    );
}
