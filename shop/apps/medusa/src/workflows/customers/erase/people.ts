import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { LinkKind, PrivacyKind } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { personKeys } from '../../../lib/person-key.ts';
import { DISH_MODULE } from '../../../modules/dish/index.ts';
import type { DishService } from '../../../modules/dish/service.ts';
import { PEOPLE_MODULE } from '../../../modules/people/index.ts';
import type { PeopleService } from '../../../modules/people/service.ts';
import {
    done,
    lines,
    momentText,
    part,
    type PersonData,
    type PersonSource,
    PersonSourceName,
} from './source.ts';

const REFUSALS = {
    newsletter: 'Nieuwsbrief',
    reminder: 'Herinneringen',
    review: 'Vraag om een beoordeling',
} as const;

const Removed = z.number();

const Titles = z.array(z.object({ id: z.string(), title: z.string() }));

function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
}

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
            .where((links) =>
                links
                    .whereIn(database.raw('lower("target")'), emails)
                    .orWhereIn(database.raw('lower("subject")'), emails)
                    .orWhereIn('subject', [
                        ...customerIds,
                        ...orderIds,
                        ...alertIds,
                    ])
                    .orWhereIn('target', customerIds),
            )
            .whereNotIn('kind', [LinkKind.Privacy, LinkKind.ShopMailbox])
            .delete(),
    );
}

function findAlerts(scope: MedusaContainer, { emails }: PersonData) {
    return peopleOf(scope).listStockAlerts({
        $or: emails.map((email) => ({ email: { $ilike: likeExactly(email) } })),
    });
}

export function likeExactly(text: string): string {
    return text.replaceAll(/[\\%_]/g, String.raw`\$&`);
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

async function readTitles(
    scope: MedusaContainer,
    dishIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
    const dishes = await scope
        .resolve(Modules.PRODUCT)
        .listProducts(
            { id: [...new Set(dishIds)] },
            { select: ['id', 'title'], take: null },
        );
    return new Map(Titles.parse(dishes).map(({ id, title }) => [id, title]));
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
    export: async (scope, person) => {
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
                .listDishTerms({}, { select: ['id', 'name'], take: null }),
        ]);
        const titles = await readTitles(scope, [
            ...saved.map(({ dish_id }) => dish_id),
            ...alerts.map(({ dish_id }) => dish_id),
        ]);
        const names = new Map(terms.map(({ id, name }) => [id, name]));
        return [
            ...part(
                'Voorkeuren',
                profiles.map((profile) => ({
                    lines: lines({
                        'Naam in je account': profile.display_name,
                        'Bevestigd e-mailadres': profile.confirmed_email,
                        'Allergenen die je mijdt': (profile.allergens ?? [])
                            .map((id) => names.get(id) ?? id)
                            .join(', '),
                        'Toestemming voor allergenen': momentText(
                            profile.allergens_consent_at,
                        ),
                        'Tekst bij die toestemming':
                            profile.allergens_consent_text,
                        'Vaste afhaaltijd': profile.preferred_pickup_time,
                        'Keuzes voor berichten': profile.message_choices
                            ? JSON.stringify(profile.message_choices)
                            : null,
                        'Toestemming voor de nieuwsbrief':
                            profile.newsletter_consent,
                        'Moment van die toestemming': momentText(
                            profile.newsletter_consent_at,
                        ),
                        'Tekst bij de nieuwsbrief':
                            profile.newsletter_consent_text,
                        'Statistieken geweigerd': profile.refused_measuring,
                    }),
                    title: 'Voorkeuren',
                })),
            ),
            ...part(
                'Eerdere e-mailadressen',
                undoLinks.map(({ expires_at, target }) => ({
                    lines: lines({
                        'E-mailadres': target,
                        'Terug te draaien tot': momentText(expires_at),
                    }),
                    title: 'Gewijzigd adres',
                })),
            ),
            ...part(
                'Bewaarde gerechten',
                saved.map(({ created_at, dish_id }) => ({
                    lines: lines({ 'Bewaard op': momentText(created_at) }),
                    title: titles.get(dish_id) ?? 'Een gerecht van eerder',
                })),
            ),
            ...part(
                'Voorraadmeldingen',
                alerts.map((alert) => ({
                    lines: lines({
                        'E-mailadres': alert.email,
                        'Bevestigd op': momentText(alert.confirmed_at),
                        'Verstuurd op': momentText(alert.sent_at),
                        'Gestopt op': momentText(alert.stopped_at),
                    }),
                    title:
                        titles.get(alert.dish_id) ?? 'Een gerecht van eerder',
                })),
            ),
            ...part(
                'Nieuwsbrief',
                signups.map((signup) => ({
                    lines: lines({
                        'E-mailadres': signup.contact,
                        Stand: signup.state,
                        'Toestemming op': momentText(signup.consent_at),
                        'Tekst bij de toestemming': signup.consent_text,
                    }),
                    title: 'Aanmelding',
                })),
            ),
            ...part('Berichten die je niet wilt', [
                ...refusals.map(({ kind, time }) => ({
                    lines: lines({ 'Geweigerd op': momentText(time) }),
                    title: REFUSALS[kind],
                })),
                ...blocked.map(({ time }) => ({
                    lines: lines({ Sinds: momentText(time) }),
                    title: 'E-mail kwam niet aan of werd ongewenst genoemd',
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
