import type {
    Logger,
    ProviderTrackAnalyticsEventDTO,
} from '@medusajs/framework/types';
import { AbstractAnalyticsProviderService } from '@medusajs/framework/utils';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readKey, readSettings } from '~/modules/system/settings/read';
import { KeyFault } from '~/modules/system/settings/row';

import { GoogleFault, OrderEvent, throwFault } from './schemas';

const COLLECT_ADDRESS = 'https://www.google-analytics.com/mp/collect';
const LONGEST_WAIT_MS = 5000;

const HttpStatus = {
    RequestTimeout: 408,
    TooManyRequests: 429,
    ServerError: 500,
} as const;

function isTemporary(status: number): boolean {
    return (
        status === HttpStatus.RequestTimeout ||
        status === HttpStatus.TooManyRequests ||
        status >= HttpStatus.ServerError
    );
}

async function readAddress(): Promise<URL> {
    const [{ measurementId }, secret] = await Promise.all([
        readSettings(SettingGroup.Google),
        readKey(SettingGroup.Google, 'measurementSecret'),
    ]);
    if (!secret.ok && secret.reason === KeyFault.Unreadable) {
        return throwFault(
            GoogleFault.TryAgain,
            'The secret of Google Analytics cannot be read',
        );
    }
    if (!secret.ok || measurementId === '') {
        return throwFault(GoogleFault.Off, 'Google Analytics is not set up');
    }
    const address = new URL(COLLECT_ADDRESS);
    address.searchParams.set('measurement_id', measurementId);
    address.searchParams.set('api_secret', secret.value);
    return address;
}

async function post(address: URL, body: object): Promise<Response> {
    try {
        return await fetch(address, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            redirect: 'manual',
            signal: AbortSignal.timeout(LONGEST_WAIT_MS),
        });
    } catch {
        return throwFault(
            GoogleFault.TryAgain,
            'Google Analytics gave no answer',
        );
    }
}

export class GoogleAnalyticsProvider extends AbstractAnalyticsProviderService {
    static override identifier = 'google-analytics';

    private readonly logger: Logger;

    constructor({ logger }: { logger: Logger }) {
        super();
        this.logger = logger;
    }

    override async track(data: ProviderTrackAnalyticsEventDTO): Promise<void> {
        const checked = OrderEvent.safeParse(data);
        if (!checked.success) {
            return throwFault(
                GoogleFault.Wrong,
                'An event for Google Analytics has a wrong shape',
            );
        }
        const { actor_id, event, properties } = checked.data;
        const { params, ...moment } = properties;
        if (!mayLeave(OutsideService.Statistics)) {
            this.logger.info(
                `Not sent to Google Analytics in this mode: ${event} ` +
                    `of order ${params.transaction_id}`,
            );
            return;
        }
        const { ok, status } = await post(await readAddress(), {
            client_id: actor_id,
            ...moment,
            events: [{ name: event, params }],
        });
        if (!ok) {
            throwFault(
                isTemporary(status) ? GoogleFault.TryAgain : GoogleFault.Wrong,
                'Google Analytics refused an event',
                status,
            );
        }
    }
}
