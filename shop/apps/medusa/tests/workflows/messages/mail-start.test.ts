import type { MedusaContainer } from '@medusajs/framework/types';
import { MessagesSettings } from '@minomarkt/shared/settings/messages';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readMailStart } from '../../../src/workflows/messages/mail-start.ts';

const { readSettings } = vi.hoisted(() => ({ readSettings: vi.fn() }));

vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readSettings,
}));

const { OrderRefunded, Receipt } = MessageKind;
const SINCE = new Date('2027-01-02T12:00:00.000Z');

interface Version {
    readonly content: object;
    readonly time: Date;
}

const saved = (day: number, kinds: object = {}): Version => ({
    content: { kinds },
    time: new Date(Date.UTC(2027, 0, day, 12)),
});

function start(kind: MessageKind, ...versions: readonly Version[]) {
    const newestFirst = versions.toReversed();
    readSettings.mockResolvedValue(
        MessagesSettings.parse(newestFirst[0]?.content ?? {}),
    );
    const scope = {
        resolve: () => ({
            listSettingVersions: async (
                { time }: { time: { $gt?: Date; $lte?: Date } },
                { take }: { take: number | null },
            ) =>
                newestFirst
                    .filter((version) =>
                        time.$gt
                            ? version.time > time.$gt
                            : version.time <= (time.$lte ?? SINCE),
                    )
                    .slice(0, take ?? undefined),
        }),
    } as unknown as MedusaContainer;
    return readMailStart(scope, SINCE, kind);
}

beforeEach(() => {
    readSettings.mockReset();
});

describe('from when a lost mail is looked for', () => {
    it('is not moved by saving another setting', async () => {
        const other = { [MessageKind.ShopStockLow]: false };
        expect(await start(OrderRefunded, saved(1), saved(8, other))).toEqual(
            SINCE,
        );
        expect(await start(OrderRefunded, saved(8, other))).toEqual(SINCE);
    });

    it('is the moment this mail went on', async () => {
        expect(
            await start(
                OrderRefunded,
                saved(1),
                saved(4, { [OrderRefunded]: false }),
                saved(6),
                saved(8, { [MessageKind.ShopStockLow]: false }),
            ),
        ).toEqual(saved(6).time);
    });

    it('is that moment too for a mail that starts off', async () => {
        const on = { [Receipt]: true };
        expect(await start(Receipt, saved(5, on), saved(8, on))).toEqual(
            saved(5).time,
        );
        expect(
            await start(Receipt, saved(1), saved(5, on), saved(8, on)),
        ).toEqual(saved(5).time);
        expect(await start(Receipt, saved(1, on), saved(8, on))).toEqual(SINCE);
    });

    it('exists when nobody ever saved these settings', async () => {
        expect(await start(OrderRefunded)).toEqual(SINCE);
    });

    it('is nothing while the mail is off', async () => {
        expect(await start(Receipt)).toBeNull();
    });
});
