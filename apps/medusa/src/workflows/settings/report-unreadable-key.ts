import type { MedusaContainer } from '@medusajs/framework/types';
import { KeyedService, KeyFault } from '@minomarkt/emails/lib/alerts';
import { OutsideService } from '@minomarkt/shared/mode';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { raiseAlertAlone } from '~/workflows/messages/raise-alert';

export interface UnreadableKey {
    readonly day: Day;
    readonly service: OutsideService;
}

const KEYED_SERVICES: Readonly<Partial<Record<OutsideService, KeyedService>>> =
    {
        [OutsideService.AddressLookup]: KeyedService.Postcode,
        [OutsideService.Algolia]: KeyedService.Algolia,
        [OutsideService.Brevo]: KeyedService.Brevo,
        [OutsideService.Google]: KeyedService.Google,
        [OutsideService.GoogleSignIn]: KeyedService.Google,
        [OutsideService.Mail]: KeyedService.Lettermint,
        [OutsideService.Mollie]: KeyedService.Mollie,
        [OutsideService.Sms]: KeyedService.Bird,
        [OutsideService.Statistics]: KeyedService.Google,
        [OutsideService.Telegram]: KeyedService.Telegram,
    };

function keyedServiceOf(service: OutsideService): KeyedService {
    const keyed = KEYED_SERVICES[service];
    if (keyed === undefined) {
        throw new Error(`The shop stores no key of ${service}`);
    }
    return keyed;
}

export async function reportUnreadableKey(
    scope: MedusaContainer,
    { day, service }: UnreadableKey,
): Promise<void> {
    const keyed = keyedServiceOf(service);
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.KeysUnreadable,
            subject: { id: `${keyed}:${day}`, type: 'service' },
            values: { fault: KeyFault.Unreadable, service: keyed },
        },
    });
}
