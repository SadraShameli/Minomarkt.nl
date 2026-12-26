import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    generateJwtToken,
    Modules,
    ProductStatus,
} from '@medusajs/framework/utils';
import { createProductsWorkflow } from '@medusajs/medusa/core-flows';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { ChoiceKind, TermKind } from '@minomarkt/shared/values/catalogue';
import { Channel, Role } from '@minomarkt/shared/values/people';

import { readProblem } from '../../../apps/medusa/src/lib/problem.ts';
import { CHOICES_MODULE } from '../../../apps/medusa/src/modules/choices/index.ts';
import type { ChoicesService } from '../../../apps/medusa/src/modules/choices/service.ts';
import { DISH_MODULE } from '../../../apps/medusa/src/modules/dish/index.ts';
import type { DishService } from '../../../apps/medusa/src/modules/dish/service.ts';
import { actorOf } from '../../../apps/medusa/src/modules/staff/access/log.ts';
import { STAFF_MODULE } from '../../../apps/medusa/src/modules/staff/index.ts';
import type { StaffService } from '../../../apps/medusa/src/modules/staff/service.ts';
import type { CatalogueAct } from '../../../apps/medusa/src/workflows/catalogue/staff-work.ts';
import type { StartedShop } from '../start.ts';

export interface MadeProduct {
    readonly productId: string;
    readonly variantId: string;
}

export interface MadeGroup {
    readonly choiceIds: readonly string[];
    readonly groupId: string;
}

export function dishesOf(scope: MedusaContainer): DishService {
    return scope.resolve<DishService>(DISH_MODULE);
}

export function choicesOf(scope: MedusaContainer): ChoicesService {
    return scope.resolve<ChoicesService>(CHOICES_MODULE);
}

export async function makeOwner(scope: MedusaContainer): Promise<StaffPerson> {
    const { email, id, name } = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .createStaffMembers({
            email: `${randomUUID()}@example.test`,
            name: 'Invented Owner',
            role: Role.Owner,
        });
    return {
        email,
        id,
        name,
        role: Role.Owner,
        secondStepDone: true,
        telegramNumbers: [],
        userId: null,
    };
}

export function actOf(owner: StaffPerson): CatalogueAct {
    return {
        actor: actorOf(owner),
        channel: Channel.Dashboard,
        key: randomUUID(),
    };
}

export async function makeProduct(
    scope: MedusaContainer,
    euros: number,
    more: { status?: ProductStatus; type_id?: string } = {},
): Promise<MadeProduct> {
    const { result } = await createProductsWorkflow(scope).run({
        input: {
            products: [
                {
                    ...more,
                    handle: `verzonnen-${randomUUID()}`,
                    options: [{ title: 'Uitvoering', values: ['Standaard'] }],
                    title: 'Verzonnen gerecht',
                    variants: [
                        {
                            manage_inventory: false,
                            options: { Uitvoering: 'Standaard' },
                            prices: [{ amount: euros, currency_code: 'eur' }],
                            title: 'Standaard',
                        },
                    ],
                },
            ],
        },
    });
    const [product] = result;
    const variant = product?.variants[0];
    if (!product || !variant) {
        throw new Error('The product was not made.');
    }
    return { productId: product.id, variantId: variant.id };
}

export async function makeCategory(scope: MedusaContainer): Promise<string> {
    const { id } = await scope
        .resolve(Modules.PRODUCT)
        .createProductCategories({
            is_active: true,
            name: `Verzonnen ${randomUUID()}`,
        });
    return id;
}

export async function makeTerm(
    scope: MedusaContainer,
    kind: TermKind = TermKind.Allergen,
): Promise<string> {
    const { id } = await dishesOf(scope).createDishTerms({
        address: randomUUID(),
        kind,
        name: 'Verzonnen kenmerk',
    });
    return id;
}

export async function makeGroup(
    scope: MedusaContainer,
    euros: readonly number[],
): Promise<MadeGroup> {
    const service = choicesOf(scope);
    const group = await service.createChoiceGroups({
        kind: ChoiceKind.Multiple,
        staff_name: 'Verzonnen groep',
        title: 'Saus',
    });
    const choiceIds: string[] = [];
    for (const [position, price] of euros.entries()) {
        const { variantId } = await makeProduct(scope, price);
        const choice = await service.createChoices({
            group_id: group.id,
            label: `Keuze ${position}`,
            position,
            variant_id: variantId,
        });
        choiceIds.push(choice.id);
    }
    return { choiceIds, groupId: group.id };
}

export async function problemOf(work: Promise<unknown>) {
    const error: unknown = await work.then(
        () => null,
        (thrown: unknown) => thrown,
    );
    return readProblem(error);
}

export async function signIn(
    { ask, scope, settings }: Pick<StartedShop, 'ask' | 'scope' | 'settings'>,
    role: Role,
) {
    const email = `${randomUUID()}@example.test`;
    const user = await scope.resolve(Modules.USER).createUsers({ email });
    await scope.resolve<StaffService>(STAFF_MODULE).createStaffMembers({
        email,
        name: 'Invented Person',
        role,
        user_id: user.id,
    });
    const identity = await scope
        .resolve(Modules.AUTH)
        .createAuthIdentities({ app_metadata: { user_id: user.id } });
    await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)('auth_mfa_factor')
        .insert({
            auth_identity_id: identity.id,
            id: `authmfa_${randomUUID()}`,
            provider: 'totp',
            status: 'enabled',
        });
    const token = generateJwtToken(
        {
            actor_id: user.id,
            actor_type: 'user',
            app_metadata: { user_id: user.id },
            auth_identity_id: identity.id,
            mfa_challenge_completed_at: new Date().toISOString(),
        },
        { expiresIn: '1h', secret: settings.JWT_SECRET ?? '' },
    );
    return async (
        method: 'DELETE' | 'GET' | 'POST',
        path: string,
        body?: unknown,
    ): Promise<{ answer: unknown; status: number }> => {
        const response = await ask(path, {
            body: body === undefined ? undefined : JSON.stringify(body),
            headers: {
                authorization: `Bearer ${token}`,
                'content-type': 'application/json',
            },
            method,
        });
        return { answer: await response.json(), status: response.status };
    };
}
