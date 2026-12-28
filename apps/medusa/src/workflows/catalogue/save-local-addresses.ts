import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { AddressKind } from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { withCatalogueLock } from '~/lib/locks';
import { throwProblem } from '~/lib/problem';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';

import {
    type LocalAddressRow,
    planLocalAddresses,
} from './plan-local-addresses';
import { OTHER_LOCALES, requireThing } from './read/read-local-addresses';
import { Handle } from './schemas';
import {
    type CatalogueAct,
    CatalogueWork,
    logCatalogue,
    runAsStaff,
} from './staff-work';
import { readSubjects, sendDishChanged } from './subjects';
import { touchedByWordsOf } from './translated-dishes';

const Address = Handle.nullable();

export const LocalAddressesBody = z.strictObject({
    addresses: z.strictObject({
        ar: Address,
        de: Address,
        en: Address,
        fa: Address,
        pl: Address,
        tr: Address,
        uk: Address,
    }),
});
export type LocalAddressesBody = z.infer<typeof LocalAddressesBody>;

export interface SaveLocalAddressesInput
    extends CatalogueAct, LocalAddressesBody {
    readonly kind: AddressKind;
    readonly thingId: string;
}

export interface SavedLocalAddresses {
    readonly fields: readonly string[];
}

interface UndoAddresses {
    readonly before: readonly LocalAddressRow[];
    readonly madeIds: readonly string[];
    readonly removedIds: readonly string[];
}

const REFERENCES: Readonly<Record<AddressKind, string>> = {
    [AddressKind.Allergen]: 'dish_term',
    [AddressKind.Category]: 'product_category',
    [AddressKind.Diet]: 'dish_term',
    [AddressKind.Dish]: 'product',
    [AddressKind.Ingredient]: 'dish_term',
    [AddressKind.Package]: 'product',
    [AddressKind.Tag]: 'product_tag',
};

const writeAddresses = createStep(
    'write-local-addresses',
    async (
        { addresses, kind, thingId }: SaveLocalAddressesInput,
        { container },
    ) => {
        const dishes = container.resolve<DishService>(DISH_MODULE);
        const [{ thing, things }, rows] = await Promise.all([
            requireThing(container, kind, thingId),
            dishes.listLocalAddresses({ kind }),
        ]);
        const { made, refused, removed, updated } = planLocalAddresses(
            thing,
            kind,
            OTHER_LOCALES.map((locale) => ({
                address: addresses[locale],
                locale,
            })),
            { rows, things },
        );
        if (refused.length > 0) {
            throwProblem(ProblemCode.DetailsMissing, {
                fields: refused.map((locale) => ({
                    fault: DetailFault.Invalid,
                    field: `addresses.${locale}`,
                })),
            });
        }
        const updatedIds = new Set(updated.map(({ id }) => id));
        const before = rows
            .filter(({ id }) => updatedIds.has(id))
            .map(({ address, id, locale, thing_id }) => ({
                address,
                id,
                kind,
                locale,
                thing_id,
            }));
        const removedIds = removed.map(({ id }) => id);
        await dishes.softDeleteLocalAddresses(removedIds);
        await dishes.updateLocalAddresses([...updated]);
        const created = await dishes.createLocalAddresses([...made]);
        const fields = [
            ...new Set(
                [...made, ...removed, ...updated].map(({ locale }) => locale),
            ),
        ];
        return new StepResponse<SavedLocalAddresses, UndoAddresses>(
            { fields },
            { before, madeIds: created.map(({ id }) => id), removedIds },
        );
    },
    async (written, { container }) => {
        if (!written) {
            return;
        }
        const dishes = container.resolve<DishService>(DISH_MODULE);
        await dishes.deleteLocalAddresses([...written.madeIds]);
        await dishes.updateLocalAddresses([...written.before]);
        await dishes.restoreLocalAddresses([...written.removedIds]);
    },
);

const tellAddressesChanged = createStep(
    'tell-local-addresses-changed',
    async (
        { kind, thingId }: { kind: AddressKind; thingId: string },
        { container, eventGroupId },
    ) => {
        const { categoryIds, productIds } = await touchedByWordsOf(
            container,
            REFERENCES[kind],
            thingId,
        );
        await sendDishChanged(
            container,
            await readSubjects(container, productIds),
            eventGroupId,
            categoryIds,
        );
        return new StepResponse(null);
    },
);

export const saveLocalAddresses = createWorkflow(
    'save-local-addresses',
    (input: SaveLocalAddressesInput) =>
        withCatalogueLock(() => {
            const saved = writeAddresses(input);
            when(
                'local-addresses-changed',
                { saved },
                (data) => data.saved.fields.length > 0,
            ).then(() => {
                tellAddressesChanged({
                    kind: input.kind,
                    thingId: input.thingId,
                });
                logCatalogue(CatalogueWork.SaveLocalAddresses, input, {
                    fields: saved.fields,
                    subject: input.thingId,
                });
            });
            return new WorkflowResponse(saved);
        }),
);

export function startSavingLocalAddresses(
    scope: MedusaContainer,
    person: StaffPerson,
    about: Pick<SaveLocalAddressesInput, 'addresses' | 'kind' | 'thingId'>,
): Promise<SavedLocalAddresses> {
    return runAsStaff(scope, person, { subject: about.thingId }, (act) =>
        saveLocalAddresses(scope).run({ input: { ...act, ...about } }),
    );
}
