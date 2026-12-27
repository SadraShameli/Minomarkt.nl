import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { LOCALES } from '@minomarkt/shared/values/locale';

import { CHOICE_COOKIE, CHOICE_REVISION } from '~/features/consent/choice';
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
                    languages: LOCALES,
                    measurementId: isProblem(settings)
                        ? ''
                        : settings.google.measurementId,
                    privateParameters: PRIVATE_PARAMETERS,
                    privatePaths: PRIVATE_PATHS,
                }),
            }}
            nonce={nonce}
        />
    );
}
