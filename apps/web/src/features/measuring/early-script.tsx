import 'server-only';

import { localizedPath } from '@minomarkt/shared/locale-path';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { getLocale } from 'next-intl/server';

import { CHOICE_COOKIE, CHOICE_REVISION } from '~/features/consent/choice';
import { readSettings } from '~/server/shop';

import { earlyScript } from './early';
import { PRIVATE_PARAMETERS, PRIVATE_PATHS } from './private-address';

export async function EarlyScript({ nonce }: { nonce?: string }) {
    const [settings, locale] = await Promise.all([
        readSettings(),
        getLocale(),
    ]);

    return (
        <script
            dangerouslySetInnerHTML={{
                __html: earlyScript({
                    choiceCookie: CHOICE_COOKIE,
                    choiceRevision: CHOICE_REVISION,
                    measurementId: isProblem(settings)
                        ? ''
                        : settings.google.measurementId,
                    privateParameters: PRIVATE_PARAMETERS,
                    privatePaths: PRIVATE_PATHS.map((path) =>
                        localizedPath(path, locale),
                    ),
                }),
            }}
            nonce={nonce}
        />
    );
}
