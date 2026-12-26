import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    AllergenConsent,
    type OwnAllergens,
    type SaveAllergensInput,
} from '@minomarkt/shared/shapes/own-dishes';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import type { ActorKind } from '@minomarkt/shared/values/people';

import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type {
    PeopleService,
    ProfileRow,
} from '../../modules/people/service.ts';
import { toTerm } from './read-catalogue.ts';

type KeptAllergens = Pick<
    ProfileRow,
    'allergens' | 'allergens_consent_at' | 'allergens_consent_text'
>;

export interface SaveAllergensForCustomerInput {
    readonly actor: {
        readonly customerId: string;
        readonly kind: typeof ActorKind.Customer;
    };
    readonly wish: SaveAllergensInput;
}

const NOTHING_KEPT: KeptAllergens = {
    allergens: null,
    allergens_consent_at: null,
    allergens_consent_text: null,
};

function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
}

async function readKept(
    scope: MedusaContainer,
    customerId: string,
): Promise<KeptAllergens> {
    const [profile] = await peopleOf(scope).listCustomerProfiles(
        { customer_id: customerId },
        { take: 1 },
    );
    return profile ?? NOTHING_KEPT;
}

function listAllergens(scope: MedusaContainer, ids: readonly string[]) {
    return ids.length === 0
        ? []
        : scope
              .resolve<DishService>(DISH_MODULE)
              .listDishTerms(
                  { id: [...ids], kind: TermKind.Allergen },
                  { order: { position: 'ASC', name: 'ASC' } },
              );
}

export function consentOf({
    allergens,
    allergens_consent_at: agreedAt,
}: Pick<
    KeptAllergens,
    'allergens' | 'allergens_consent_at'
>): AllergenConsent {
    if (agreedAt !== null) {
        return AllergenConsent.Given;
    }
    return (allergens ?? []).length > 0
        ? AllergenConsent.ToAsk
        : AllergenConsent.None;
}

export async function readOwnAllergens(
    scope: MedusaContainer,
    customerId: string,
): Promise<OwnAllergens> {
    const kept = await readKept(scope, customerId);
    const terms = await listAllergens(scope, kept.allergens ?? []);
    return { allergens: terms.map(toTerm), consent: consentOf(kept) };
}

async function toKeep(
    scope: MedusaContainer,
    customerId: string,
    wish: SaveAllergensInput,
): Promise<KeptAllergens> {
    if (!wish.consent) {
        return NOTHING_KEPT;
    }
    const [kept, terms] = await Promise.all([
        readKept(scope, customerId),
        listAllergens(scope, wish.allergenIds),
    ]);
    const isSameConsent =
        kept.allergens_consent_at !== null &&
        kept.allergens_consent_text === wish.consentText;
    return {
        allergens: terms.map(({ id }) => id),
        allergens_consent_at: isSameConsent
            ? kept.allergens_consent_at
            : new Date(),
        allergens_consent_text: wish.consentText,
    };
}

const saveAllergensStep = createStep(
    'save-allergens-step',
    async (
        { actor: { customerId }, wish }: SaveAllergensForCustomerInput,
        { container },
    ) => {
        const before = await peopleOf(container).changeProfile(
            customerId,
            await toKeep(container, customerId, wish),
        );
        return new StepResponse(undefined, {
            agreedAt: before.allergens_consent_at?.toISOString() ?? null,
            allergens: before.allergens,
            customerId,
            text: before.allergens_consent_text,
        });
    },
    async (undo, { container }) => {
        if (undo) {
            await peopleOf(container).changeProfile(undo.customerId, {
                allergens: undo.allergens,
                allergens_consent_at:
                    undo.agreedAt === null ? null : new Date(undo.agreedAt),
                allergens_consent_text: undo.text,
            });
        }
    },
);

const readOwnAllergensStep = createStep(
    'read-own-allergens',
    async (customerId: string, { container }) =>
        new StepResponse(await readOwnAllergens(container, customerId)),
);

export const saveAllergens = createWorkflow(
    'save-allergens',
    (input: WorkflowData<SaveAllergensForCustomerInput>) => {
        saveAllergensStep(input);
        return new WorkflowResponse(
            readOwnAllergensStep(input.actor.customerId),
        );
    },
);
