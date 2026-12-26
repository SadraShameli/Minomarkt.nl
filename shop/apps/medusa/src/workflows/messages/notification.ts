import type {
    CreateNotificationDTO,
    MedusaContainer,
} from '@medusajs/framework/types';
import { Modules, NotificationStatus } from '@medusajs/framework/utils';

const NOBODY = '';
const SENDINGS_AT_ONCE = 500;

interface StoredNotification {
    readonly created_at: Date | string;
    readonly external_id: string | null;
    readonly id: string;
    readonly status: NotificationStatus;
}

interface NotificationFilter {
    readonly created_at?: { $lt: Date };
    readonly idempotency_key?: string | string[];
    readonly to?: string[] | { $ne: string };
}

interface StoredNotifications {
    listNotifications(
        filters: NotificationFilter | { $or: NotificationFilter[] },
        config: { take?: number },
    ): Promise<StoredNotification[]>;
    updateNotifications(
        values:
            | { id: string; status: NotificationStatus }
            | { id: string; to: string }[],
    ): Promise<unknown>;
}

export interface EarlierSending {
    readonly firstTriedAt: Date;
    readonly isSent: boolean;
    readonly serviceNumber: string | null;
    readonly wasCutOff: boolean;
}

export type Sending = Omit<CreateNotificationDTO, 'idempotency_key'> & {
    readonly key: string;
};

function storedNotifications(scope: MedusaContainer): StoredNotifications {
    return scope.resolve(
        Modules.NOTIFICATION,
    ) as unknown as StoredNotifications;
}

export async function readSending(
    scope: MedusaContainer,
    key: string,
): Promise<EarlierSending | null> {
    const stored = storedNotifications(scope);
    const [found] = await stored.listNotifications(
        { idempotency_key: key },
        { take: 1 },
    );
    if (!found) {
        return null;
    }
    const wasCutOff = found.status === NotificationStatus.PENDING;
    if (wasCutOff) {
        await stored.updateNotifications({
            id: found.id,
            status: NotificationStatus.FAILURE,
        });
    }
    return {
        firstTriedAt: new Date(found.created_at),
        isSent: found.status === NotificationStatus.SUCCESS,
        serviceNumber: found.external_id,
        wasCutOff,
    };
}

export async function sendNow(
    scope: MedusaContainer,
    { key, ...sending }: Sending,
): Promise<string | null> {
    await scope
        .resolve(Modules.NOTIFICATION)
        .createNotifications({ ...sending, idempotency_key: key });
    const sent = await readSending(scope, key);
    if (!sent?.isSent) {
        throw new Error('Medusa did not note the message as sent');
    }
    return sent.serviceNumber;
}

async function emptyReceivers(
    stored: StoredNotifications,
    found: readonly StoredNotification[],
): Promise<number> {
    if (found.length > 0) {
        await stored.updateNotifications(
            found.map(({ id }) => ({ id, to: NOBODY })),
        );
    }
    return found.length;
}

export async function forgetSendings(
    scope: MedusaContainer,
    keys: readonly string[],
    receivers: readonly string[],
): Promise<number> {
    const stored = storedNotifications(scope);
    return emptyReceivers(
        stored,
        await stored.listNotifications(
            { $or: [{ idempotency_key: [...keys] }, { to: [...receivers] }] },
            {},
        ),
    );
}

export async function forgetOldSendings(
    scope: MedusaContainer,
    before: Date,
): Promise<number> {
    const stored = storedNotifications(scope);
    let forgotten = 0;
    let found = SENDINGS_AT_ONCE;
    while (found === SENDINGS_AT_ONCE) {
        found = await emptyReceivers(
            stored,
            await stored.listNotifications(
                { created_at: { $lt: before }, to: { $ne: NOBODY } },
                { take: SENDINGS_AT_ONCE },
            ),
        );
        forgotten += found;
    }
    return forgotten;
}
