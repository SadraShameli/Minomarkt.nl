import {
    createWorkflow,
    transform,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { KeyedService, KeyFault } from '@minomarkt/emails/lib/alerts';
import { OutsideService } from '@minomarkt/shared/mode';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { raiseAlert } from '../messages/raise-alert.ts';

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

export const reportUnreadableKey = createWorkflow(
    'report-unreadable-key',
    (input: UnreadableKey) => {
        const subject = transform({ input }, ({ input: { day, service } }) => ({
            type: 'service',
            id: `${keyedServiceOf(service)}:${day}`,
        }));
        const values = transform({ input }, ({ input: { service } }) => ({
            fault: KeyFault.Unreadable,
            service: keyedServiceOf(service),
        }));
        raiseAlert(AlertKind.KeysUnreadable, subject, values);
        return new WorkflowResponse(subject);
    },
);
