import type {
    AuthContext,
    MedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { guard } from '../../../src/api/middlewares.ts';
import { catalogue } from '../../../src/api/rules/catalogue.ts';
import { findRule } from '../../../src/api/rules/index.ts';
import { Access } from '../../../src/api/rules/types.ts';
import { readProblem } from '../../../src/lib/problem.ts';
import { throwUnauthorized } from '../../../src/lib/session.ts';
import { STAFF_ACTIONS } from '../../../src/modules/staff/access/actions.ts';
import { layoutFor } from '../../../src/modules/staff/access/layouts.ts';

const SIGNED_IN: AuthContext = {
    actor_id: 'user_invented',
    actor_type: 'user',
    app_metadata: {},
    auth_identity_id: 'authid_invented',
    user_metadata: {},
};

const doubles = vi.hoisted(() => ({
    applyLimits: vi.fn(),
    authenticate: vi.fn(),
    requireStaff: vi.fn(),
    writeRefused: vi.fn(),
}));

vi.mock('@sentry/bun', () => ({
    captureException: vi.fn(),
    getIsolationScope: () => null,
    withIsolationScope: (work: () => unknown) => work(),
}));

vi.mock('@medusajs/framework/http', async (load) => ({
    ...(await load<object>()),
    authenticate: () => doubles.authenticate,
}));

vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => ({ SITE_KEY: 'invented-site-key' }),
}));

vi.mock('../../../src/api/limits/apply.ts', () => ({
    applyLimits: doubles.applyLimits,
}));

vi.mock('../../../src/modules/staff/access/log.ts', async (load) => ({
    ...(await load<object>()),
    writeRefused: doubles.writeRefused,
}));

vi.mock('../../../src/modules/staff/access/require-staff.ts', async (load) => ({
    ...(await load<object>()),
    requireStaff: doubles.requireStaff,
}));

const addresses = catalogue.rules.map(({ address, method, role }) => ({
    address: address.replaceAll(/:\w+/g, 'invented_1'),
    method,
    role,
}));

async function ask(
    { address, method }: (typeof addresses)[number],
    auth?: AuthContext,
) {
    const next = vi.fn();
    const response = { sendStatus: vi.fn() };
    const error: unknown = await guard(
        {
            auth_context: auth,
            get: () => undefined,
            headers: {},
            method,
            path: address,
            scope: {},
        } as unknown as MedusaRequest,
        response as unknown as MedusaResponse,
        next,
    ).then(
        () => null,
        (thrown: unknown) => thrown,
    );
    return { error, passed: next.mock.calls.length === 1 };
}

function signInAs(role: Role): void {
    doubles.requireStaff.mockResolvedValue({
        email: 'invented@example.test',
        id: 'staff_invented',
        name: 'Invented Person',
        role,
        secondStepDone: true,
        telegramNumbers: [],
        userId: 'user_invented',
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    doubles.applyLimits.mockResolvedValue(true);
    doubles.authenticate.mockImplementation(
        (_request: unknown, _response: unknown, next: () => void) => next(),
    );
});

describe('the pages of the catalogue', () => {
    it.each(Object.values(Role))(
        'show %s the actions above the list of dishes',
        (role) => {
            const { default_configuration: layout } = layoutFor(
                catalogue.layouts ?? [],
                'product.list',
                role,
            );
            expect(layout?.configuration.widgets).toEqual({
                'widget:dish-list-actions': { order: -1 },
            });
        },
    );
});

describe('the technical data of Medusa', () => {
    it.each([
        'price_list.details',
        'product.details',
        'product_category.details',
        'product_tag.details',
    ])('is hidden on %s', (zone) => {
        const { default_configuration: layout } = layoutFor(
            catalogue.layouts ?? [],
            zone,
            Role.Owner,
        );
        expect(layout?.configuration.widgets).toMatchObject({
            'core:JsonViewSection': { hidden: true },
            'core:MetadataSection': { hidden: true },
        });
    });
});

describe('the addresses of the catalogue', () => {
    it.each(addresses)('$method $address opens for the owner', async (row) => {
        signInAs(Role.Owner);
        expect((await ask(row, SIGNED_IN)).passed).toBe(true);
    });

    it.each(addresses)('$method $address for staff: $role', async (row) => {
        signInAs(Role.Staff);
        const { error, passed } = await ask(row, SIGNED_IN);
        expect(passed).toBe(row.role === Access.Staff);
        expect(readProblem(error)?.code).toBe(
            passed ? undefined : ProblemCode.NotAllowed,
        );
    });

    it.each(addresses)('$method $address without a session', async (row) => {
        doubles.requireStaff.mockImplementation(() => throwUnauthorized());
        const { error, passed } = await ask(row);
        expect(passed).toBe(false);
        expect(error).toMatchObject({ type: 'unauthorized' });
    });

    it('ask the role of their action', () => {
        for (const rule of catalogue.rules) {
            if ('action' in rule && rule.action !== undefined) {
                expect(rule.role).toBe(STAFF_ACTIONS[rule.action].role);
            }
        }
    });

    it('give staff only reading and the switch', () => {
        const forStaff = catalogue.rules
            .filter(({ role }) => role === Access.Staff)
            .map(({ address, method }) => `${method} ${address}`);
        expect(forStaff.toSorted()).toEqual([
            'GET /admin/shop/availability',
            'GET /admin/shop/dishes',
            'GET /admin/shop/dishes/:id',
            'GET /admin/shop/packages',
            'GET /admin/shop/packages/:id',
            'POST /admin/shop/availability',
        ]);
    });

    it('take a file of 2 MB only at the import', () => {
        const large = catalogue.rules
            .filter(({ body }) => body?.sizeLimit === '3mb')
            .map(({ address }) => address);
        expect(large.toSorted()).toEqual([
            '/admin/shop/dishes/import',
            '/admin/shop/dishes/import/look',
        ]);
    });

    it.each([
        ['POST', '/admin/price-lists'],
        ['POST', '/admin/price-lists/plist_1'],
        ['DELETE', '/admin/price-lists/plist_1'],
        ['POST', '/admin/price-lists/plist_1/prices/batch'],
        ['POST', '/admin/price-lists/plist_1/products'],
    ])('open %s %s to the owner', (method, address) => {
        expect(findRule(method, address)?.role).toBe(Access.Owner);
    });

    it.each([
        ['POST', '/admin/products/prod_1/variants'],
        ['DELETE', '/admin/products/prod_1/variants/variant_1'],
        ['POST', '/admin/product-options'],
        ['POST', '/admin/product-types'],
        ['DELETE', '/admin/inventory-items/iitem_1'],
    ])('keep %s %s closed', (method, address) => {
        expect(findRule(method, address)).toBeNull();
    });
});
