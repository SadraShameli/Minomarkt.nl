import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules, PromotionStatus } from '@medusajs/framework/utils';
import { MESSAGES } from '@minomarkt/emails';
import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { GooglePermission } from '@minomarkt/shared/settings/google';
import { Settings } from '@minomarkt/shared/settings/groups';
import { BotKey, botKeyName } from '@minomarkt/shared/settings/telegram';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { BookingState, DepositMode } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { COUPONS_MODULE } from '~/modules/coupons/index';
import type { CouponsService } from '~/modules/coupons/service';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { isHeld } from '~/modules/pickup/count';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { chosenTimeOf } from '~/modules/pickup/times';
import {
    changedFields,
    type Fields,
    type KeyTexts,
} from '~/modules/system/settings/change';
import {
    contentOf,
    keyOf,
    type SettingRow,
} from '~/modules/system/settings/row';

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
} from './ask-service.ts';
import { fitsHours } from './fits-hours.ts';
import { readSettingRow } from './read/owner-settings.ts';

const LIVE_KEY_PREFIX = 'live_';
const MOST_NAMED_ORDERS = 10;

export interface WantedSettings {
    readonly content: Fields;
    readonly group: SettingGroup;
    readonly keys: KeyTexts;
}

interface KeySource {
    readonly keys: KeyTexts;
    readonly row: SettingRow | null;
}

interface Question<Group extends SettingGroup> extends KeySource {
    readonly after: Settings<Group>;
    readonly before: Settings<Group>;
    readonly changed: ReadonlySet<string>;
    readonly scope: MedusaContainer;
}

type Check<Group extends SettingGroup> = (
    question: Question<Group>,
) => Promise<string[]> | string[];

function refuse(fault: DetailFault, ...fields: readonly string[]): never {
    return throwProblem(ProblemCode.DetailsMissing, {
        fields: fields.map((field) =>
            fault === DetailFault.Required
                ? { field, fault: DetailFault.Required }
                : { field, fault: DetailFault.Invalid },
        ),
    });
}

function valueOf({ keys, row }: KeySource, name: string): string | null {
    const typed = keys[name];
    if (typed !== undefined) {
        return typed;
    }
    const stored = keyOf(row, name);
    return stored.ok ? stored.value : null;
}

function refuseTyped(keys: KeyTexts, ...names: readonly string[]): void {
    const typed = names.filter((name) => keys[name] !== undefined);
    if (typed.length > 0) {
        refuse(DetailFault.Invalid, ...typed);
    }
}

async function warnIfSilent(
    answer: Promise<ServiceAnswer>,
    field: string,
    service: string,
): Promise<string[]> {
    switch (await answer) {
        case ServiceAnswer.Refused: {
            return refuse(DetailFault.Invalid, field);
        }
        case ServiceAnswer.Unknown: {
            return [
                `${service} gaf geen duidelijk antwoord. We weten dus niet of dit werkt.`,
            ];
        }
        case ServiceAnswer.Good:
        case ServiceAnswer.NotAsked: {
            return [];
        }
    }
}

async function together(
    answers: readonly Promise<string[]>[],
): Promise<string[]> {
    return [...new Set((await Promise.all(answers)).flat())];
}

const checkCompany: Check<typeof SettingGroup.Company> = ({
    after,
    before,
}) => [
    ...(before.vat !== '' && after.vat === ''
        ? ['Zonder btw-nummer kloppen je bonnen niet.']
        : []),
    ...(before.legalName !== '' && after.legalName === ''
        ? [
              'Zonder de naam bij de KvK kloppen je bonnen en juridische teksten niet.',
          ]
        : []),
];

const checkHours: Check<typeof SettingGroup.Hours> = async ({
    after,
    before,
    scope,
}) => {
    const now = new Date();
    const pickup = scope.resolve<PickupService>(PICKUP_MODULE);
    const bookings = (
        await pickup.listPickupBookings(
            {
                order_id: { $ne: null },
                starts_at: { $gt: now },
                state: BookingState.Active,
            },
            { order: { starts_at: 'ASC' }, take: null },
        )
    ).filter((booking) => isHeld(booking, now));
    const otherDays = await pickup.listPickupDays(
        { day: [...new Set(bookings.map(({ day }) => day))] },
        { take: null },
    );
    const outside = bookings.flatMap(({ ends_at, order_id, starts_at }) => {
        const time = chosenTimeOf({ endsAt: ends_at, startsAt: starts_at });
        return order_id !== null &&
            fitsHours(time, before, otherDays) &&
            !fitsHours(time, after, otherDays)
            ? [order_id]
            : [];
    });
    if (outside.length === 0) {
        return [];
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { order_id: outside },
            { select: ['order_id', 'visible_number'], take: null },
        );
    const numbers = new Map(
        records.map(({ order_id, visible_number }) => [
            order_id,
            `#${visible_number}`,
        ]),
    );
    const named = outside
        .slice(0, MOST_NAMED_ORDERS)
        .map((id) => numbers.get(id) ?? id);
    const others = outside.length - named.length;
    const list = [...named, ...(others > 0 ? [`en nog ${others}`] : [])].join(
        ', ',
    );
    return [
        `Deze bestellingen vallen buiten de nieuwe tijden: ${list}. Ze blijven staan tot je ze zelf verzet of annuleert.`,
    ];
};

async function hasMailbox(scope: MedusaContainer): Promise<boolean> {
    const row = await readSettingRow(scope, SettingGroup.Messages);
    return Boolean(row?.content.shopMailbox);
}

const checkOrdering: Check<typeof SettingGroup.Ordering> = async ({
    after,
    changed,
    scope,
}) => {
    if (
        changed.has('depositMode') &&
        after.depositMode === DepositMode.Separate
    ) {
        refuse(DetailFault.Invalid, 'depositMode');
    }
    if (
        changed.has('withdrawalEnabled') &&
        after.withdrawalEnabled &&
        !(await hasMailbox(scope))
    ) {
        refuse(DetailFault.Invalid, 'withdrawalEnabled');
    }
    return changed.has('vatDay')
        ? [
              'De andere btw-dag geldt alleen voor nieuwe bestellingen. Verander dit alleen als je boekhouder het zegt.',
          ]
        : [];
};

const checkWelcome: Check<typeof SettingGroup.Welcome> = async ({
    after: { enabled, promotionId },
    changed,
    scope,
}) => {
    if (promotionId === null || !(enabled || changed.has('promotionId'))) {
        return [];
    }
    const [[promotion], [rule]] = await Promise.all([
        scope
            .resolve(Modules.PROMOTION)
            .listPromotions({ id: [promotionId] }, { take: 1 }),
        scope
            .resolve<CouponsService>(COUPONS_MODULE)
            .listCouponRules(
                { promotion_id: promotionId, welcome_offer: true },
                { take: 1 },
            ),
    ]);
    return promotion?.status === PromotionStatus.ACTIVE && rule
        ? []
        : refuse(DetailFault.Invalid, 'promotionId');
};

const checkNewsletter: Check<typeof SettingGroup.Newsletter> = async ({
    after: { brevoListId, enabled },
    changed,
    keys,
    row,
}) => {
    refuseTyped(keys, 'webhookSecret');
    const key = valueOf({ keys, row }, 'brevoKey');
    const missing = [
        ...(key === null ? ['brevoKey'] : []),
        ...(brevoListId === '' ? ['brevoListId'] : []),
    ];
    if (enabled && missing.length > 0) {
        refuse(DetailFault.Required, ...missing);
    }
    if (key === null) {
        return [];
    }
    const isNewKey = keys.brevoKey !== undefined;
    const ofKey = isNewKey
        ? await warnIfSilent(askBrevoKey(key), 'brevoKey', 'Brevo')
        : [];
    const ofList =
        brevoListId !== '' && (isNewKey || changed.has('brevoListId'))
            ? await warnIfSilent(
                  askBrevoList(key, brevoListId),
                  'brevoListId',
                  'Brevo',
              )
            : [];
    return [...new Set([...ofKey, ...ofList])];
};

const WHAT_STOPS: Readonly<Partial<Record<MessageKind, string>>> = {
    [MessageKind.OrderConfirmed]:
        'Klanten met een e-mailadres krijgen dan geen bevestiging van hun bestelling.',
    [MessageKind.SignInLink]: 'Inloggen met een link werkt dan niet.',
    [MessageKind.SignInLinkNew]:
        'Een account maken met een link werkt dan niet.',
    [MessageKind.SignInLinkCheckout]:
        'Inloggen met een link bij het afrekenen werkt dan niet.',
    [MessageKind.SignInLinkStaff]:
        'Medewerkers lezen dan niet waar ze moeten inloggen.',
    [MessageKind.PasswordReset]:
        'Klanten kunnen dan geen nieuw wachtwoord instellen.',
    [MessageKind.EmailConfirm]:
        'Klanten kunnen hun e-mailadres dan niet bevestigen.',
    [MessageKind.EmailChangeConfirm]:
        'Klanten kunnen hun e-mailadres dan niet wijzigen.',
    [MessageKind.EmailChangeNotice]:
        'Klanten merken het dan niet als iemand anders hun e-mailadres wijzigt.',
    [MessageKind.StaffInvite]:
        'Nieuwe medewerkers krijgen dan geen uitnodiging.',
    [MessageKind.StaffPasswordReset]:
        'Medewerkers kunnen dan geen nieuw wachtwoord instellen.',
    [MessageKind.StaffEmailConfirm]:
        'Medewerkers kunnen hun e-mailadres dan niet wijzigen.',
    [MessageKind.PrivacyConfirmCopy]:
        'Klanten kunnen hun gegevens dan niet opvragen.',
    [MessageKind.PrivacyConfirmErase]:
        'Klanten kunnen hun gegevens dan niet laten wissen.',
    [MessageKind.PrivacyCopyReady]:
        'Klanten krijgen hun opgevraagde gegevens dan niet.',
    [MessageKind.PrivacyErased]:
        'Klanten horen dan niet dat hun gegevens zijn gewist.',
    [MessageKind.StockAlertConfirm]:
        'Klanten kunnen dan geen voorraadmelding aanvragen.',
    [MessageKind.ShopMailboxConfirm]:
        'Je kunt het adres voor meldingen dan niet meer wijzigen.',
};

const checkMessages: Check<typeof SettingGroup.Messages> = ({
    after,
    before,
}) => {
    if (before.shopMailbox !== '' && after.shopMailbox === '') {
        refuse(DetailFault.Required, 'shopMailbox');
    }
    return MESSAGES.entries.flatMap(({ kind, label }) => {
        const effect = WHAT_STOPS[kind];
        return effect !== undefined && before.kinds[kind] && !after.kinds[kind]
            ? [`"${label}" gaat uit. ${effect}`]
            : [];
    });
};

const checkTelegram: Check<typeof SettingGroup.Telegram> = ({
    after: { bots },
    keys,
    row,
}) => {
    const tokens: ReadonlySet<string> = new Set(
        bots.map(({ id }) => botKeyName(id, BotKey.Token)),
    );
    const unknown = Object.keys(keys).filter((name) => !tokens.has(name));
    if (unknown.length > 0) {
        refuse(DetailFault.Invalid, ...unknown);
    }
    const missing = bots
        .filter(({ enabled }) => enabled)
        .map(({ id }) => botKeyName(id, BotKey.Token))
        .filter((name) => valueOf({ keys, row }, name) === null);
    if (missing.length > 0) {
        refuse(DetailFault.Required, ...missing);
    }
    return together(
        Object.entries(keys).map(([name, token]) =>
            warnIfSilent(askTelegram(token), name, 'Telegram'),
        ),
    );
};

const checkGoogle: Check<typeof SettingGroup.Google> = ({
    after,
    before,
    changed,
    keys,
    row,
}) => {
    refuseTyped(keys, 'refreshToken');
    const { given } = before.permissions;
    const isConnected =
        given.includes(GooglePermission.BusinessProfile) &&
        ['clientSecret', 'refreshToken'].every(
            (name) => valueOf({ keys, row }, name) !== null,
        );
    const isTurnedOn = after.menuEnabled && !before.menuEnabled;
    const missing = [
        ...(['accountId', 'locationId'] as const).filter(
            (field) =>
                after[field] === '' && (isTurnedOn || before[field] !== ''),
        ),
        ...(isTurnedOn && !isConnected ? ['permissions'] : []),
    ];
    if (after.menuEnabled && missing.length > 0) {
        refuse(DetailFault.Required, ...missing);
    }
    const endsConnection =
        given.length > 0 &&
        (changed.has('clientId') || keys.clientSecret !== undefined);
    return endsConnection
        ? ['De verbinding met Google stopt. Verbind Google hierna opnieuw.']
        : [];
};

const checkSearch: Check<typeof SettingGroup.Search> = ({
    after: { appId, searchKey },
    changed,
    keys,
    row,
}) => {
    const isNewApp = changed.has('appId');
    const isNewSearchKey = changed.has('searchKey') && searchKey !== '';
    if (appId === '') {
        return isNewSearchKey || keys.writeKey !== undefined
            ? refuse(DetailFault.Required, 'appId')
            : [];
    }
    const writeKey = valueOf({ keys, row }, 'writeKey');
    return together([
        ...(searchKey !== '' && (isNewApp || isNewSearchKey)
            ? [
                  warnIfSilent(
                      askAlgoliaSearchKey(appId, searchKey),
                      'searchKey',
                      'Algolia',
                  ),
              ]
            : []),
        ...(writeKey !== null && (isNewApp || keys.writeKey !== undefined)
            ? [
                  warnIfSilent(
                      askAlgoliaWriteKey(appId, writeKey),
                      'writeKey',
                      'Algolia',
                  ),
              ]
            : []),
    ]);
};

const checkErrors: Check<typeof SettingGroup.Errors> = ({ after, before }) =>
    after.sendPersonalData && !before.sendPersonalData
        ? [
              'Bij een fout gaan dan het accountnummer en e-mailadres van de ingelogde klant of medewerker mee naar Sentry. Je privacytekst zegt nu dat we die er eerst uit halen. Pas daarom eerst op de pagina Privacybeleid de tekst bij Sentry aan: "Bij een fout krijgt Sentry ook je accountnummer en e-mailadres als je bent ingelogd."',
          ]
        : [];

const checkRunning: Check<typeof SettingGroup.Running> = ({ after, before }) =>
    after.jobsStopped && !before.jobsStopped
        ? [
              'Alle taken stoppen. Herinneringen, rapporten en controles van betalingen wachten tot je ze weer aanzet.',
          ]
        : [];

function checkPostcode({ keys, row }: KeySource): Promise<string[]>[] {
    const { postcodeKey, postcodeSecret } = keys;
    if (postcodeKey === undefined && postcodeSecret === undefined) {
        return [];
    }
    const key = valueOf({ keys, row }, 'postcodeKey');
    const secret = valueOf({ keys, row }, 'postcodeSecret');
    if (key === null) {
        return refuse(DetailFault.Required, 'postcodeKey');
    }
    if (secret === null) {
        return refuse(DetailFault.Required, 'postcodeSecret');
    }
    return [
        warnIfSilent(
            askPostcode(key, secret),
            postcodeKey === undefined ? 'postcodeSecret' : 'postcodeKey',
            'Postcode.eu',
        ),
    ];
}

const checkKeysOfServices: Check<typeof SettingGroup.Keys> = async ({
    after,
    before,
    keys,
    row,
}) => {
    const { birdKey, lettermintKey, lettermintTeamKey, mollieKey } = keys;
    if (
        mollieKey?.startsWith(LIVE_KEY_PREFIX) &&
        readMode() !== ShopMode.Live
    ) {
        refuse(DetailFault.Invalid, 'mollieKey');
    }
    const hasNoBird = valueOf({ keys, row }, 'birdKey') === null;
    const answers = await together([
        ...checkPostcode({ keys, row }),
        ...(birdKey === undefined
            ? []
            : [warnIfSilent(askBird(birdKey), 'birdKey', 'Bird')]),
        ...(lettermintKey === undefined
            ? []
            : [
                  warnIfSilent(
                      askLettermintKey(lettermintKey),
                      'lettermintKey',
                      'Lettermint',
                  ),
              ]),
        ...(lettermintTeamKey === undefined
            ? []
            : [
                  warnIfSilent(
                      askLettermintTeam(lettermintTeamKey),
                      'lettermintTeamKey',
                      'Lettermint',
                  ),
              ]),
    ]);
    return after.smsEnabled && !before.smsEnabled && hasNoBird
        ? [...answers, 'Sms blijft uit tot je ook de Bird-sleutel invult.']
        : answers;
};

const nothingToCheck = (): string[] => [];

const CHECKS: { readonly [Group in SettingGroup]: Check<Group> } = {
    [SettingGroup.Company]: checkCompany,
    [SettingGroup.Hours]: checkHours,
    [SettingGroup.Restaurant]: nothingToCheck,
    [SettingGroup.Ordering]: checkOrdering,
    [SettingGroup.Pickup]: nothingToCheck,
    [SettingGroup.Points]: nothingToCheck,
    [SettingGroup.Welcome]: checkWelcome,
    [SettingGroup.Reviews]: nothingToCheck,
    [SettingGroup.Newsletter]: checkNewsletter,
    [SettingGroup.Messages]: checkMessages,
    [SettingGroup.Telegram]: checkTelegram,
    [SettingGroup.Printing]: nothingToCheck,
    [SettingGroup.Google]: checkGoogle,
    [SettingGroup.Search]: checkSearch,
    [SettingGroup.Errors]: checkErrors,
    [SettingGroup.Keys]: checkKeysOfServices,
    [SettingGroup.Running]: checkRunning,
};

async function runCheck<Group extends SettingGroup>(
    scope: MedusaContainer,
    group: Group,
    { before, row }: Pick<Question<Group>, 'before' | 'row'>,
    { content, keys }: Pick<WantedSettings, 'content' | 'keys'>,
): Promise<string[]> {
    const changed = new Set(changedFields({ ...before }, content));
    if (changed.size === 0 && Object.keys(keys).length === 0) {
        return [];
    }
    const after = Settings[group].parse(content) as Settings<Group>;
    return CHECKS[group]({ after, before, changed, keys, row, scope });
}

export async function checkSettings(
    scope: MedusaContainer,
    { group, ...wanted }: WantedSettings,
): Promise<string[]> {
    const row = await readSettingRow(scope, group);
    const before = contentOf(group, row);
    return runCheck(scope, group, { before, row }, wanted);
}
