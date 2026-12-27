import 'server-only';

import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { isProblem } from '@minomarkt/shared/shapes/answers';

import { readPageLinks } from '~/server/content/page-links';
import { readSettings } from '~/server/shop';

import { ConsentRoot } from './notice/root';

const USUAL_POLICY_ADDRESS = '/cookiebeleid/';

export async function ConsentPlace({ nonce }: { nonce?: string }) {
    const [settings, links] = await Promise.all([
        readSettings(),
        readPageLinks(),
    ]);
    const known = isProblem(settings) ? null : settings;

    return (
        <ConsentRoot
            containerId={known?.google.tagManagerId ?? ''}
            deliveryUrl={known?.restaurant.deliveryUrl ?? ''}
            mayMeasure={mayLeave(OutsideService.Statistics)}
            measurementId={known?.google.measurementId ?? ''}
            nonce={nonce}
            policyAddress={links.cookies?.address ?? USUAL_POLICY_ADDRESS}
        />
    );
}
