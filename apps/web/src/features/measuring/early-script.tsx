import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';

import {
    CHOICE_COOKIE,
    CHOICE_REVISION,
    OLD_CHOICE_COOKIE,
    OLD_CHOICE_SEPARATOR,
    OLD_CHOICE_VERSION,
} from '~/features/consent/choice';
import { readSettings } from '~/server/shop';

import { earlyScript } from './early';
import { PRIVATE_PARAMETERS, PRIVATE_PATHS } from './private-address';

export async function EarlyScript({ nonce }: { nonce?: string }) {
    const settings = await readSettings();

    return (
        <script
            dangerouslySetInnerHTML={{
                __html: earlyScript({
                    choiceCookie: CHOICE_COOKIE,
                    choiceRevision: CHOICE_REVISION,
                    measurementId: isProblem(settings)
                        ? ''
                        : settings.google.measurementId,
                    oldChoiceCookie: OLD_CHOICE_COOKIE,
                    oldChoiceSeparator: OLD_CHOICE_SEPARATOR,
                    oldChoiceVersion: OLD_CHOICE_VERSION,
                    privateParameters: PRIVATE_PARAMETERS,
                    privatePaths: PRIVATE_PATHS,
                }),
            }}
            nonce={nonce}
        />
    );
}
