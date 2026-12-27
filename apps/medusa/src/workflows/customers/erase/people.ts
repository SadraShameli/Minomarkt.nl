import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { LinkKind, PrivacyKind } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { personKeys } from '~/lib/person-key';
import { escapeLike } from '~/lib/typed-words';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { peopleOf } from '~/modules/people/people-of';
import { dishNamesInLanguage } from '~/workflows/customers/read/dish-names';
import { inLanguage } from '~/workflows/menu/in-language';

import {
    done,
    lines,
    momentText,
    part,
    type PersonData,
    type PersonSource,
    PersonSourceName,
} from './source';

const REFUSALS = {
    newsletter: 'file.titles.newsletter',
    reminder: 'file.titles.reminders',
    review: 'file.titles.review',
} as const;

const Removed = z.number();

export function keysOf({ emails, phones }: PersonData): {
    readonly emailKeys: string[];
    readonly phoneKeys: string[];
} {
    return {
        emailKeys: emails.flatMap(
            (email) => personKeys({ email }).emailKey ?? [],
        ),
        phoneKeys: phones.flatMap(
            (phone) => personKeys({ phone }).phoneKey ?? [],
        ),
    };
}

async function eraseLinks(
    scope: MedusaContainer,
    { customerIds, emails, orderIds }: PersonData,
    alertIds: readonly string[],
): Promise<number> {
    const database = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    return Removed.parse(
        await database('one_time_link')
            .where((links) => {
                void links
                    .whereRaw('lower("target") = any(?)', [[...emails]])
                    .orWhereRaw('lower("subject") = any(?)', [[...emails]])
                    .orWhereIn('subject', [
                        ...customerIds,
                        ...orderIds,
                        ...alertIds,
                    ])
                    .orWhereIn('target', customerIds);
            })
            .whereNotIn('kind', [LinkKind.Privacy, LinkKind.ShopMailbox])
            .delete(),
    );
}

function findAlerts(scope: MedusaContainer, { emails }: PersonData) {
    return peopleOf(scope).listStockAlerts({
        $or: emails.map((email) => ({ email: { $ilike: escapeLike(email) } })),
    });
}

async function findRefusals(scope: MedusaContainer, person: PersonData) {
    const { emailKeys, phoneKeys } = keysOf(person);
    const people = peopleOf(scope);
    const [refusals, blocked] = await Promise.all([
        people.listMessageRefusals({
            $or: [{ email_key: emailKeys }, { phone_key: phoneKeys }],
        }),
        people.listBlockedAddresses({
            email_key: emailKeys,
            released_by: null,
        }),
    ]);
    return { blocked, refusals };
}

export const people: PersonSource = {
    erase: async (scope, person) => {
        const own = peopleOf(scope);
        const { customerIds, emails } = person;
        const { emailKeys, phoneKeys } = keysOf(person);
        const alerts =
            emails.length === 0 ? [] : await findAlerts(scope, person);
        const alertIds = alerts.map(({ id }) => id);
        const links = await eraseLinks(scope, person, alertIds);
        const saved = await own.listSavedDishes(
            { customer_id: [...customerIds] },
            { select: ['id'], take: null },
        );
        await own.deleteStockAlerts(alertIds);
        await own.deleteSavedDishes(saved.map(({ id }) => id));
        await own.updatePrivacyRequests({
            data: { contact: null, file: null, file_ends_at: null },
            selector: {
                $or: [{ email_key: emailKeys }, { phone_key: phoneKeys }],
                kind: PrivacyKind.Copy,
            },
        });
        return done(alerts.length + links + saved.length);
    },
    export: async (scope, person, words) => {
        const { locale, t } = words;
        const { customerIds, emails } = person;
        const own = peopleOf(scope);
        const ofPerson = { customer_id: [...customerIds] };
        const { emailKeys } = keysOf(person);
        const [
            profiles,
            saved,
            alerts,
            signups,
            undoLinks,
            { blocked, refusals },
            terms,
        ] = await Promise.all([
            own.listCustomerProfiles(ofPerson),
            own.listSavedDishes(ofPerson, { take: null }),
            emails.length === 0 ? [] : findAlerts(scope, person),
            own.listNewsletterSignups({ email_key: emailKeys }),
            own.listOneTimeLinks({
                expires_at: { $gt: new Date() },
                kind: LinkKind.EmailUndo,
                subject: [...customerIds],
                used_at: null,
            }),
            findRefusals(scope, person),
            scope
                .resolve<DishService>(DISH_MODULE)
                .listDishTerms(
                    {},
                    { select: ['id', 'name'], take: null, withDeleted: true },
                ),
        ]);
        const [titles, shownTerms] = await Promise.all([
            dishNamesInLanguage(scope, locale, [
                ...saved.map(({ dish_id }) => dish_id),
                ...alerts.map(({ dish_id }) => dish_id),
            ]),
            inLanguage(
                scope,
                locale,
                terms.map(({ id, name }) => ({ id, name })),
            ),
        ]);
        const names = new Map(shownTerms.map(({ id, name }) => [id, name]));
        return [
            ...part(
                t('file.titles.preferences'),
                profiles.map((profile) => ({
                    lines: lines(words, {
                        displayName: profile.display_name,
                        confirmedEmail: profile.confirmed_email,
                        avoidedAllergens: (profile.allergens ?? [])
                            .flatMap((id) => names.get(id) ?? [])
                            .join(', '),
                        allergenConsent: momentText(
                            words,
                            profile.allergens_consent_at,
                        ),
                        allergenConsentText: profile.allergens_consent_text,
                        pickupTime: profile.preferred_pickup_time,
                        newsletterConsent: profile.newsletter_consent,
                        newsletterConsentOn: momentText(
                            words,
                            profile.newsletter_consent_at,
                        ),
                        newsletterConsentText: profile.newsletter_consent_text,
                        refusedStatistics: profile.refused_measuring,
                    }),
                    title: t('file.titles.preferences'),
                })),
            ),
            ...part(
                t('file.titles.earlierEmails'),
                undoLinks.map(({ expires_at, target }) => ({
                    lines: lines(words, {
                        email: target,
                        undoUntil: momentText(words, expires_at),
                    }),
                    title: t('file.titles.changedAddress'),
                })),
            ),
            ...part(
                t('file.titles.savedDishes'),
                saved.map(({ created_at, dish_id }) => ({
                    lines: lines(words, {
                        savedOn: momentText(words, created_at),
                    }),
                    title: titles.get(dish_id) ?? t('file.titles.oldDish'),
                })),
            ),
            ...part(
                t('file.titles.stockAlerts'),
                alerts.map((alert) => ({
                    lines: lines(words, {
                        email: alert.email,
                        confirmedOn: momentText(words, alert.confirmed_at),
                        sentOn: momentText(words, alert.sent_at),
                        stoppedOn: momentText(words, alert.stopped_at),
                    }),
                    title:
                        titles.get(alert.dish_id) ?? t('file.titles.oldDish'),
                })),
            ),
            ...part(
                t('file.titles.newsletter'),
                signups.map((signup) => ({
                    lines: lines(words, {
                        email: signup.contact,
                        state: t(`file.signupStates.${signup.state}`),
                        consentOn: momentText(words, signup.consent_at),
                        consentText: signup.consent_text,
                    }),
                    title: t('file.titles.signup'),
                })),
            ),
            ...part(t('file.titles.refused'), [
                ...refusals.map(({ kind, time }) => ({
                    lines: lines(words, { refusedOn: momentText(words, time) }),
                    title: t(REFUSALS[kind]),
                })),
                ...blocked.map(({ time }) => ({
                    lines: lines(words, { since: momentText(words, time) }),
                    title: t('file.titles.blocked'),
                })),
            ]),
        ];
    },
    name: PersonSourceName.People,
    tables: [
        'blocked_address',
        'message_refusal',
        'one_time_link',
        'privacy_request',
        'saved_dish',
        'stock_alert',
    ],
};
