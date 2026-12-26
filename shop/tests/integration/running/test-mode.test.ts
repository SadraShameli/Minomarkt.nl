import './watch-https.ts';

import { readdirSync } from 'node:fs';
import { join, parse } from 'node:path';

import type { ProviderSendNotificationDTO } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { MailRoute } from '@minomarkt/emails/lib/sender';
import {
    mayLeave,
    OutsideService,
    readMode,
    ShopMode,
} from '@minomarkt/shared/mode';
import { ErrorsSettings } from '@minomarkt/shared/settings/errors';
import { GooglePermission } from '@minomarkt/shared/settings/google';
import { PaymentType } from '@minomarkt/shared/shapes/measuring';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { NextRequest } from 'next/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { openBrevo } from '../../../apps/medusa/src/lib/brevo/client.ts';
import { pretendBrevo } from '../../../apps/medusa/src/lib/brevo/pretend.ts';
import {
    googleClient,
    requireLeave,
} from '../../../apps/medusa/src/lib/google/client.ts';
import {
    GoogleAction,
    GoogleFault,
    readGoogleFault,
} from '../../../apps/medusa/src/lib/google/errors.ts';
import { reportGoodTurn } from '../../../apps/medusa/src/lib/jobs/heartbeat.ts';
import { loadJobs } from '../../../apps/medusa/src/lib/jobs/run-job.ts';
import { findAddress } from '../../../apps/medusa/src/lib/postcode/client.ts';
import {
    readSendFault,
    SendFaultName,
} from '../../../apps/medusa/src/lib/sending.ts';
import { openAlgolia } from '../../../apps/medusa/src/modules/algolia/client.ts';
import {
    BirdService,
    readSmsState,
} from '../../../apps/medusa/src/modules/bird/service.ts';
import {
    AdConsent,
    OrderEventName,
} from '../../../apps/medusa/src/modules/google-analytics/schemas.ts';
import { GoogleAnalyticsProvider } from '../../../apps/medusa/src/modules/google-analytics/service.ts';
import {
    LettermintService,
    releaseAtLettermint,
    ReleaseResult,
} from '../../../apps/medusa/src/modules/lettermint/service.ts';
import {
    MollieResult,
    readMethods,
    readPayment,
} from '../../../apps/medusa/src/modules/mollie/client.ts';
import { encryptKeys } from '../../../apps/medusa/src/modules/system/settings/change.ts';
import { TelegramChatService } from '../../../apps/medusa/src/modules/telegram-chat/service.ts';
import { connectBot } from '../../../apps/medusa/src/telegram/connection.ts';
import { pushAlgoliaOrder } from '../../../apps/medusa/src/workflows/measuring/send-algolia-order.ts';
import { readAddressFigures } from '../../../apps/medusa/src/workflows/running/read-speed.ts';
import {
    askAlgoliaSearchKey,
    askAlgoliaWriteKey,
    askBird,
    askBrevoKey,
    askBrevoList,
    askLettermintKey,
    askLettermintTeam,
    askPostcode,
    askTelegram,
    ServiceAnswer,
} from '../../../apps/medusa/src/workflows/settings/ask-service.ts';
import { readOwnerSettings } from '../../../apps/medusa/src/workflows/settings/read/owner-settings.ts';
import { saveSettings } from '../../../apps/medusa/src/workflows/settings/save-settings.ts';
import { proxy } from '../../../apps/web/src/proxy.ts';
import { startReports } from '../../../packages/observing/src/sentry.ts';
import { makeStaff } from '../customers/invented-owner.ts';
import { MEDUSA_FOLDER } from '../places.ts';
import { type StartedShop, startShop } from '../start.ts';
import { CALLERS, findCallers } from './callers.ts';
import { Outside } from './outside.ts';

vi.mock('~/environment', () => ({
    environment: {
        MEDUSA_URL: 'http://medusa.example.test:9000',
        SITE_KEY: 'invented-key-of-this-test-only-1',
    },
}));

const JOBS_TIME = 240_000;
const JOB_WITHOUT_TURNS = 'worker-state';

const BOT = 'main';
const CUSTOMER = {
    chat: '-1000000000002',
    email: 'klant@example.test',
    phone: '+31612345678',
} as const;
const TESTER = {
    chat: '-1000000000001',
    email: 'staff@example.test',
    phone: '+31687654321',
} as const;

const LIVE_KEYS = {
    algoliaWriteKey: 'invented-write-key',
    birdKey: 'bk_eu1_invented',
    brevoKey: 'xkeysib-invented',
    lettermintKey: 'invented-sending-token',
    lettermintTeamKey: 'invented-team-token',
    mollieKey: 'live_inventedinventedinventedinvented',
    postcodeKey: 'invented-postcode-key',
    postcodeSecret: 'invented-postcode-secret',
    telegramToken: '1000000001:invented-token-of-this-test',
} as const;

const ALGOLIA_APP = 'INVENTED';
const LIVE_LIST = 'live_site_v1';

const Host = {
    Bird: 'eu1.platform.bird.com',
    Brevo: 'api.brevo.com',
    Lettermint: 'api.lettermint.co',
    Mollie: 'api.mollie.com',
    Postcode: 'api.postcode.eu',
    Telegram: 'api.telegram.org',
} as const;

let outside: Outside;
let shop: StartedShop;
let owner: StaffPerson;

function jobNames(): string[] {
    return readdirSync(join(MEDUSA_FOLDER, 'src/jobs')).map(
        (file) => parse(file).name,
    );
}

async function save(
    group: SettingGroup,
    content: Record<string, unknown>,
    keys: Record<string, string> = {},
): Promise<void> {
    const { version } = await readOwnerSettings(shop.scope, group);
    await saveSettings(shop.scope).run({
        input: {
            channel: Channel.System,
            content,
            encryptedKeys: encryptKeys(keys),
            group,
            isWhole: false,
            person: owner,
            version,
        },
    });
}

async function saveLiveSettings(): Promise<void> {
    await save(
        SettingGroup.Keys,
        { birdSender: 'Invented', mollieProfileId: 'pfl_invented' },
        {
            birdKey: LIVE_KEYS.birdKey,
            googleMapsKey: 'invented-maps-key',
            lettermintKey: LIVE_KEYS.lettermintKey,
            lettermintTeamKey: LIVE_KEYS.lettermintTeamKey,
            mollieKey: LIVE_KEYS.mollieKey,
            postcodeKey: LIVE_KEYS.postcodeKey,
            postcodeSecret: LIVE_KEYS.postcodeSecret,
        },
    );
    await save(
        SettingGroup.Telegram,
        { bots: [{ enabled: true, id: BOT }] },
        { [`${BOT}:token`]: LIVE_KEYS.telegramToken },
    );
    await save(
        SettingGroup.Newsletter,
        { brevoListId: '1', brevoTemplateId: '1', enabled: true },
        { brevoKey: LIVE_KEYS.brevoKey },
    );
    await save(
        SettingGroup.Search,
        {
            appId: ALGOLIA_APP,
            enabled: true,
            searchKey: 'invented-search-key',
        },
        { writeKey: LIVE_KEYS.algoliaWriteKey },
    );
    await save(
        SettingGroup.Google,
        {
            accountId: '1',
            analyticsPropertyId: '1',
            clientId: 'invented-client',
            locationId: '1',
            measurementId: 'G-INVENTED',
            menuEnabled: true,
            merchantAccountId: '1',
            merchantDataSource: '1',
            permissions: {
                fingerprint: 'invented',
                given: Object.values(GooglePermission),
            },
            tagManagerId: 'GTM-INVENTED',
        },
        {
            clientSecret: 'invented-client-secret',
            measurementSecret: 'invented-measurement-secret',
            refreshToken: 'invented-refresh-token',
        },
    );
    await save(SettingGroup.Errors, {
        browserDsn: 'https://invented@o1.ingest.de.sentry.io/1',
        enabled: true,
        serverDsn: 'https://invented@o1.ingest.de.sentry.io/2',
        serverTraces: 1,
    });
}

beforeAll(async () => {
    outside = await Outside.started();
    shop = await startShop({
        mode: ShopMode.Test,
        settings: {
            ...outside.settings,
            JOB_MONITORS: JSON.stringify(
                Object.fromEntries(
                    jobNames().map((name) => [
                        name,
                        `https://monitor.example.test/${name}`,
                    ]),
                ),
            ),
            MEDUSA_DISABLE_TELEMETRY: 'true',
            SENTRY_ORGANIZATION: 'invented',
            SENTRY_READ_KEY: 'invented-read-key',
            TEST_RECEIVERS: Object.values(TESTER).join(','),
        },
    });
    owner = await makeStaff(shop.scope);
    await saveLiveSettings();
    for (const program of [shop.server, shop.worker]) {
        await program.stop();
        await program.start();
    }
});

afterAll(async () => {
    await shop?.stop();
    await outside?.stop();
});

function notification(
    to: string,
    content: object,
    details: object = {},
): ProviderSendNotificationDTO {
    return {
        channel: 'invented',
        content,
        from: 'winkel@example.test',
        provider_data: {
            key: `key-${to}`,
            message: 'message_invented',
            ...details,
        },
        template: 'invented',
        to,
    } as unknown as ProviderSendNotificationDTO;
}

function mailTo(address: string): ProviderSendNotificationDTO {
    return notification(
        address,
        {
            headers: {},
            html: '<p>Verzonnen</p>',
            replyTo: 'winkel@example.test',
            subject: 'Verzonnen',
            text: 'Verzonnen',
        },
        { route: MailRoute.Transactional },
    );
}

function smsTo(phone: string): ProviderSendNotificationDTO {
    return notification(phone, { text: 'Verzonnen' });
}

function chatTo(chat: string): ProviderSendNotificationDTO {
    return notification(
        chat,
        { buttons: [], text: 'Verzonnen' },
        { bot: BOT, isProtected: false, isSilent: true, topic: null },
    );
}

async function sendFaultOf(work: Promise<unknown>): Promise<string | null> {
    try {
        await work;
        return null;
    } catch (error) {
        return readSendFault(error)?.name ?? 'unnamed';
    }
}

async function googleFaultOf(
    permission: GooglePermission,
): Promise<string | null> {
    try {
        await googleClient(permission);
        return null;
    } catch (error) {
        return readGoogleFault(error)?.fault ?? 'unnamed';
    }
}

async function expectNobody(): Promise<void> {
    expect(await outside.takeHosts()).toEqual([]);
}

async function expectOnly(host: string): Promise<void> {
    expect(await outside.takeHosts()).toEqual([host]);
}

async function expectOnlyTesters(
    host: string,
    send: (to: 'customer' | 'tester') => Promise<unknown>,
): Promise<void> {
    expect(await sendFaultOf(send('customer'))).toBe(SendFaultName.HeldBack);
    await expectNobody();
    expect(await sendFaultOf(send('tester'))).not.toBe(SendFaultName.HeldBack);
    await expectOnly(host);
}

const CASES: Readonly<Record<OutsideService, () => Promise<void>>> = {
    [OutsideService.Mollie]: async () => {
        for (const answer of [
            await readPayment('tr_invented'),
            await readMethods(),
        ]) {
            expect(answer).toMatchObject({
                detail: 'This key may not be used in this mode',
                result: MollieResult.NoAnswer,
            });
        }
        await expectNobody();
        await save(SettingGroup.Keys, {}, {
            mollieKey: 'test_inventedinventedinventedinvented',
        });
        await readPayment('tr_invented');
        await save(SettingGroup.Keys, {}, { mollieKey: LIVE_KEYS.mollieKey });
        await expectOnly(Host.Mollie);
    },
    [OutsideService.Mail]: async () => {
        const mail = new LettermintService();
        await expectOnlyTesters(Host.Lettermint, (to) =>
            mail.send(
                mailTo(to === 'tester' ? TESTER.email : CUSTOMER.email),
            ),
        );
        expect(await releaseAtLettermint(CUSTOMER.email)).toBe(
            ReleaseResult.HeldBack,
        );
        await expectNobody();
    },
    [OutsideService.Sms]: async () => {
        const sms = new BirdService();
        await expectOnlyTesters(Host.Bird, (to) =>
            sms.send(smsTo(to === 'tester' ? TESTER.phone : CUSTOMER.phone)),
        );
        expect(
            await sendFaultOf(readSmsState('sms_invented', CUSTOMER.phone)),
        ).toBe(SendFaultName.HeldBack);
        await expectNobody();
    },
    [OutsideService.Telegram]: async () => {
        const chat = new TelegramChatService();
        await expectOnlyTesters(Host.Telegram, (to) =>
            chat.send(chatTo(to === 'tester' ? TESTER.chat : CUSTOMER.chat)),
        );
        const connection = await connectBot(BOT);
        expect(connection).not.toBeNull();
        for (const call of [
            async () => connection?.api.getMe(),
            async () =>
                connection?.api.sendMessage(CUSTOMER.chat, 'Verzonnen'),
            async () =>
                connection?.api.setWebhook('https://shop.example.test/'),
        ]) {
            expect(await sendFaultOf(call())).toBe(SendFaultName.HeldBack);
        }
        await expectNobody();
    },
    [OutsideService.Google]: async () => {
        for (const permission of [
            GooglePermission.Analytics,
            GooglePermission.BusinessProfile,
            GooglePermission.SearchConsole,
        ]) {
            expect(await googleFaultOf(permission)).toBe(GoogleFault.HeldBack);
        }
        await expectNobody();
    },
    [OutsideService.MerchantCenter]: async () => {
        expect(await googleFaultOf(GooglePermission.MerchantCenter)).toBe(
            GoogleFault.HeldBack,
        );
        await expectNobody();
    },
    [OutsideService.Brevo]: async () => {
        const brevo = await openBrevo();
        expect(brevo).toBe(pretendBrevo);
        const contact = { email: CUSTOMER.email };
        await brevo?.addToList(contact);
        await brevo?.invite(contact, 'https://shop.example.test/');
        await brevo?.forget(CUSTOMER.email);
        await expectNobody();
    },
    [OutsideService.Statistics]: async () => {
        await new GoogleAnalyticsProvider({
            logger: shop.scope.resolve(ContainerRegistrationKeys.LOGGER),
        }).track({
            actor_id: '1234567890.1700000000',
            event: OrderEventName.OrderPlaced,
            properties: {
                consent: {
                    ad_personalization: AdConsent.Denied,
                    ad_user_data: AdConsent.Denied,
                },
                params: {
                    currency: 'EUR',
                    engagement_time_msec: 1,
                    items: [
                        {
                            item_id: '17',
                            item_name: 'Verzonnen gerecht',
                            price: 10,
                            quantity: 1,
                        },
                    ],
                    payment_type: PaymentType.Ideal,
                    transaction_id: '1042',
                    value: 10,
                },
                timestamp_micros: 1_799_496_000_000_000,
            },
        });
        expect(await pushAlgoliaOrder({ events: [], result: null })).toEqual({
            answer: 'never',
        });
        await expectNobody();
    },
    [OutsideService.Algolia]: async () => {
        expect(await openAlgolia(LIVE_LIST)).toBeNull();
        expect(await openAlgolia()).toBeNull();
        expect(await openAlgolia('test_site_v1')).not.toBeNull();
        await expectNobody();
    },
    [OutsideService.SearchEngines]: async () => {
        for (const path of ['/', '/producten/', '/robots.txt']) {
            const answer = proxy(
                new NextRequest(`https://shop.example.test${path}`),
            );
            expect(answer.headers.get('X-Robots-Tag')).toBe('noindex');
        }
        await expectNobody();
    },
    [OutsideService.KeyCheck]: async () => {
        const questions = [
            [Host.Telegram, () => askTelegram(LIVE_KEYS.telegramToken)],
            [Host.Brevo, () => askBrevoKey(LIVE_KEYS.brevoKey)],
            [Host.Brevo, () => askBrevoList(LIVE_KEYS.brevoKey, '1')],
            [Host.Lettermint, () => askLettermintKey(LIVE_KEYS.lettermintKey)],
            [
                Host.Lettermint,
                () => askLettermintTeam(LIVE_KEYS.lettermintTeamKey),
            ],
            [Host.Bird, () => askBird(LIVE_KEYS.birdKey)],
            [
                Host.Postcode,
                () =>
                    askPostcode(
                        LIVE_KEYS.postcodeKey,
                        LIVE_KEYS.postcodeSecret,
                    ),
            ],
        ] as const;
        for (const [host, ask] of questions) {
            expect(await ask()).toBe(ServiceAnswer.Unknown);
            await expectOnly(host);
        }
        for (const ask of [askAlgoliaSearchKey, askAlgoliaWriteKey]) {
            expect(await ask(ALGOLIA_APP, LIVE_KEYS.algoliaWriteKey)).toBe(
                ServiceAnswer.Unknown,
            );
            const hosts = await outside.takeHosts();
            expect(hosts.length).toBeGreaterThan(0);
            for (const host of hosts) {
                expect(host).toMatch(/\.algolia(?:net\.com|\.net)$/i);
            }
        }
    },
    [OutsideService.GoogleSignIn]: async () => {
        expect(() => {
            requireLeave(OutsideService.GoogleSignIn, GoogleAction.Connect);
        }).not.toThrow();
        await expectNobody();
    },
    [OutsideService.AddressLookup]: async () => {
        await expect(
            findAddress(shop.scope, {
                addition: '',
                number: '1',
                postcode: '1234AB',
            }),
        ).rejects.toThrow();
        await expectOnly(Host.Postcode);
    },
    [OutsideService.ErrorReports]: async () => {
        const start = vi.fn();
        await startReports({
            program: 'invented',
            read: async () =>
                ErrorsSettings.parse({
                    serverDsn: 'https://invented@o1.ingest.de.sentry.io/2',
                }),
            redisAddress: shop.settings.REDIS_URL ?? '',
            start,
        });
        expect(start).not.toHaveBeenCalled();
        await reportGoodTurn(shop.scope, 'check-prices');
        const until = new Date();
        expect(
            await readAddressFigures({
                from: new Date(until.getTime() - 60_000),
                until,
            }),
        ).toBeNull();
        await expectNobody();
    },
};

describe('a test shop with a copy of the live settings', () => {
    it('is in the mode "test", whatever settings came along', () => {
        expect(readMode()).toBe(ShopMode.Test);
        expect(mayLeave(OutsideService.Mollie, LIVE_KEYS.mollieKey)).toBe(
            false,
        );
    });

    it('starts its programs without a call to the outside', async () => {
        await expectNobody();
    });

    it('has a case for every service', () => {
        expect(Object.keys(CASES).toSorted()).toEqual(
            Object.values(OutsideService).toSorted(),
        );
    });

    it('knows every place in the code that opens a call', () => {
        expect(findCallers()).toEqual(Object.keys(CALLERS).toSorted());
    });

    it.each(Object.entries(CASES))('keeps to its limits: %s', async (_, check) => {
        await outside.takeHosts();
        await check();
    });

    it(
        'reaches nobody with any of its jobs',
        async () => {
            const jobs = await loadJobs();
            expect(
                [
                    ...jobs.map(({ config }) => config.name),
                    JOB_WITHOUT_TURNS,
                ].toSorted(),
            ).toEqual(jobNames().toSorted());
            await outside.takeHosts();
            for (const job of jobs) {
                await job.runByHand(shop.scope);
                expect({
                    hosts: await outside.takeHosts(),
                    job: job.config.name,
                }).toEqual({ hosts: [], job: job.config.name });
            }
        },
        JOBS_TIME,
    );
});
