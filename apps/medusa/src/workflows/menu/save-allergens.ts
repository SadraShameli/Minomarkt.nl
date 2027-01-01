import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type {
    OwnAllergens,
    SaveAllergensInput,
} from '@minomarkt/shared/shapes/own-dishes';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    type ActorKind,
    AllergenConsent,
} from '@minomarkt/shared/values/people';

import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { peopleOf } from '~/modules/people/people-of';
import type { ProfileRow } from '~/modules/people/service';

import { toTerm } from './read-catalogue';
import { termsInLanguage } from './terms-in-language';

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
}: Pick<KeptAllergens, 'allergens' | 'allergens_consent_at'>): AllergenConsent {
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

export async function allergensInLanguage(
    scope: MedusaContainer,
    language: Locale,
    own: OwnAllergens,
): Promise<OwnAllergens> {
    return {
        ...own,
        allergens: await termsInLanguage(scope, language, own.allergens),
    };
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
    const hasAgreed = kept.allergens_consent_at !== null;
    return {
        allergens: terms.map(({ id }) => id),
        allergens_consent_at: hasAgreed
            ? kept.allergens_consent_at
            : new Date(),
        allergens_consent_text: hasAgreed
            ? kept.allergens_consent_text
            : wish.consentText,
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
