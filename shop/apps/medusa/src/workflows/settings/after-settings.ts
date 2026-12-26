import { randomBytes } from 'node:crypto';

import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { updateStockLocationsWorkflow } from '@medusajs/medusa/core-flows';
import { CompanySettings } from '@minomarkt/shared/settings/company';
import { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import {
    BotKey,
    botKeyName,
    TelegramSettings,
} from '@minomarkt/shared/settings/telegram';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { type PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import {
    encryptKeys,
    type Fields,
} from '../../modules/system/settings/change.ts';
import {
    KeyFault,
    keyOf,
    type SettingRow,
} from '../../modules/system/settings/row.ts';
import { SetupFault } from '../../telegram/setup.ts';
import { raiseAlert } from '../messages/raise-alert.ts';
import { telegramSetup } from '../telegram/telegram-setup.ts';
import { readSettingRow } from './read/owner-settings.ts';
import { saveSettings } from './save-settings.ts';

const COUNTRY = 'nl';
const SECRET_BYTES = 32;

export interface AfterSettingsInput {
    readonly after: Fields;
    readonly before: Fields;
    readonly fields: readonly string[];
    readonly group: SettingGroup;
    readonly person: StaffPerson;
    readonly version: string;
}

type WayThatGoesOn = PayMethod | typeof WayToPay.Cash;

interface WayOnInput {
    readonly version: string;
    readonly way: WayThatGoesOn;
}

interface SetUpInput {
    readonly saved: AfterSettingsInput;
    readonly secrets: readonly string[];
}

function webhookSecretsOf({
    after,
    group,
}: Pick<AfterSettingsInput, 'after' | 'group'>): string[] {
    switch (group) {
        case SettingGroup.Newsletter:
            return ['webhookSecret'];
        case SettingGroup.Telegram:
            return TelegramSettings.parse(after).bots.map(({ id }) =>
                botKeyName(id, BotKey.WebhookSecret),
            );
        default:
            return [];
    }
}

function missingSecrets(
    saved: AfterSettingsInput,
    row: SettingRow | null,
): string[] {
    return webhookSecretsOf(saved).filter((name) => {
        const secret = keyOf(row, name);
        return !secret.ok && secret.reason === KeyFault.Missing;
    });
}

function botsToSetUp({
    saved: { after, before, fields, group },
    secrets,
}: SetUpInput): string[] {
    if (group !== SettingGroup.Telegram) {
        return [];
    }
    const wasOn = new Set(
        TelegramSettings.parse(before)
            .bots.filter(({ enabled }) => enabled)
            .map(({ id }) => id),
    );
    return TelegramSettings.parse(after)
        .bots.filter(
            ({ enabled, id }) =>
                enabled &&
                (!wasOn.has(id) ||
                    fields.includes(botKeyName(id, BotKey.Token)) ||
                    secrets.includes(botKeyName(id, BotKey.WebhookSecret))),
        )
        .map(({ id }) => id);
}

function waysOf(content: Fields): WayThatGoesOn[] {
    const { payMethods, waysToPay } = OrderingSettings.parse(content);
    return [
        ...(waysToPay.includes(WayToPay.Online) ? payMethods : []),
        ...(waysToPay.includes(WayToPay.Cash) ? [WayToPay.Cash] : []),
    ];
}

function waysThatGoOn({
    after,
    before,
    group,
}: AfterSettingsInput): WayThatGoesOn[] {
    if (group !== SettingGroup.Ordering) {
        return [];
    }
    const earlier = waysOf(before);
    return waysOf(after).filter((way) => !earlier.includes(way));
}

const makeSecretsStep = createStep(
    'make-webhook-secrets',
    async (saved: AfterSettingsInput, { container }) => {
        const { group, person, version } = saved;
        const secrets = missingSecrets(
            saved,
            await readSettingRow(container, group),
        );
        if (secrets.length > 0) {
            await saveSettings(container).run({
                input: {
                    channel: Channel.System,
                    content: {},
                    encryptedKeys: encryptKeys(
                        Object.fromEntries(
                            secrets.map((name) => [
                                name,
                                randomBytes(SECRET_BYTES).toString(
                                    'base64url',
                                ),
                            ]),
                        ),
                    ),
                    group,
                    isWhole: false,
                    person,
                    version,
                },
            });
        }
        return new StepResponse(secrets);
    },
);

const setUpBotsStep = createStep(
    'set-up-changed-bots',
    async (input: SetUpInput, { container }) => {
        const bots = botsToSetUp(input);
        for (const bot of bots) {
            const { result } = await telegramSetup(container).run({
                input: { bot, person: input.saved.person },
            });
            const failed = result.bots.find(
                ({ fault }) =>
                    fault !== null && fault !== SetupFault.HeldBack,
            );
            if (failed) {
                throw new Error(
                    `Telegram was not set up for ${bot}: ${failed.fault}`,
                );
            }
        }
        return new StepResponse(bots);
    },
);

const reportWayOn = createWorkflow(
    'report-payment-way-on',
    (input: WorkflowData<WayOnInput>) => {
        const subject = transform({ input }, ({ input: { version, way } }) => ({
            event: version,
            id: way,
            type: 'payment_way',
        }));
        const values = transform({ input }, ({ input: { way } }) => ({ way }));
        raiseAlert(AlertKind.PaymentWayOn, subject, values);
        return new WorkflowResponse(subject);
    },
);

const reportWaysStep = createStep(
    'report-payment-ways-on',
    async (saved: AfterSettingsInput, { container }) => {
        const ways = waysThatGoOn(saved);
        for (const way of ways) {
            await reportWayOn(container).run({
                input: { version: saved.version, way },
            });
        }
        return new StepResponse(ways);
    },
);

const writeAddressStep = createStep(
    'write-address-to-location',
    async (
        { after, fields, group }: AfterSettingsInput,
        { container },
    ) => {
        if (group !== SettingGroup.Company || !fields.includes('address')) {
            return new StepResponse(null);
        }
        const [store] = await container
            .resolve(Modules.STORE)
            .listStores({}, { select: ['default_location_id'], take: 1 });
        const locationId = store?.default_location_id;
        if (!locationId) {
            throw new Error('The shop has no stock location');
        }
        const { city, postcode, street } =
            CompanySettings.parse(after).address;
        await updateStockLocationsWorkflow(container).run({
            input: {
                selector: { id: locationId },
                update: {
                    address: {
                        address_1: street,
                        city,
                        country_code: COUNTRY,
                        postal_code: postcode,
                    },
                },
            },
        });
        return new StepResponse(locationId);
    },
);

export const afterSettings = createWorkflow(
    'after-settings',
    (input: WorkflowData<AfterSettingsInput>) => {
        const secrets = makeSecretsStep(input);
        const bots = setUpBotsStep({ saved: input, secrets });
        const ways = reportWaysStep(input);
        const location = writeAddressStep(input);
        return new WorkflowResponse({ bots, location, secrets, ways });
    },
);
