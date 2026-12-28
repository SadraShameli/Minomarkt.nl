import type {
    AuthContext,
    MedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { MedusaError } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { answerError, bodyRoutes, guard, readVisit } from '~/api/middlewares';
import { Access, Method } from '~/api/rules/types';
import type { Address, Rule } from '~/api/rules/types';
import { throwProblem } from '~/lib/problem';
import { throwUnauthorized } from '~/lib/session';

const SITE_KEY = 'invented-site-key-with-enough-characters';
const STAFF: AuthContext = {
    actor_id: 'user_invented',
    actor_type: 'user',
    app_metadata: {},
    auth_identity_id: 'authid_invented',
    user_metadata: {},
};
const CUSTOMER: AuthContext = {
    ...STAFF,
    actor_id: 'cus_invented',
    actor_type: 'customer',
};
const PERSON = {
    email: 'invented@example.test',
    id: 'staff_invented',
    name: 'Invented Person',
    role: Role.Staff as Role,
    secondStepDone: true,
    telegramNumbers: [],
    userId: 'user_invented',
};

const doubles = vi.hoisted(() => ({
    applyLimits:
        vi.fn<
            (asked: {
                customerId?: unknown;
                request: { auth_context?: unknown };
            }) => unknown
        >(),
    authenticate: vi.fn(),
    captureError: vi.fn(),
    forgetHeaders: vi.fn(),
    logView: vi.fn(),
    nameCaller: vi.fn(),
    readCustomer: vi.fn(),
    readToken: vi.fn(),
    requireCustomer: vi.fn(),
    noteAdmitted: vi.fn(),
    requireStaff: vi.fn(),
    requireStaffSettingUp: vi.fn(),
    writeRefused: vi.fn(),
}));

vi.mock('@minomarkt/observability/caller', () => ({
    forgetHeaders: doubles.forgetHeaders,
    nameCaller: doubles.nameCaller,
}));

vi.mock('@minomarkt/observability/logger', () => ({
    captureError: doubles.captureError,
}));

vi.mock('@medusajs/framework/http', async (load) => ({
    ...(await load<object>()),
    authenticate: () => doubles.authenticate,
    getAuthContextFromJwtToken: doubles.readToken,
}));

vi.mock('~/environment', () => ({
    readEnvironment: () => ({ SITE_KEY }),
}));

vi.mock('~/api/limits/apply', () => ({
    applyLimits: doubles.applyLimits,
}));

vi.mock('~/modules/people/access/require-customer', () => ({
    readCustomer: doubles.readCustomer,
    requireCustomer: doubles.requireCustomer,
}));

vi.mock('~/modules/staff/access/log', async (load) => ({
    ...(await load<object>()),
    logView: doubles.logView,
    writeRefused: doubles.writeRefused,
}));

vi.mock('~/modules/staff/access/require-staff', async (load) => ({
    ...(await load<object>()),
    noteAdmitted: doubles.noteAdmitted,
    requireStaff: doubles.requireStaff,
    requireStaffSettingUp: doubles.requireStaffSettingUp,
}));

interface Asked {
    readonly auth?: AuthContext;
    readonly key?: string;
    readonly pageOf?: string;
    readonly query?: object;
    readonly session?: { auth_context?: AuthContext };
}

function responseDouble() {
    const response = {
        json: vi.fn(),
        sendStatus: vi.fn(),
        set: vi.fn(),
        status: vi.fn(),
    };
    response.status.mockReturnValue(response);
    return response;
}

async function ask(method: string, url: string, asked: Asked = {}) {
    const [path = ''] = url.split('?', 1);
    const request = {
        auth_context: asked.auth,
        get: (name: string) =>
            ({ 'x-page-person': asked.pageOf, 'x-site-key': asked.key })[name],
        headers: {},
        method,
        path,
        query: asked.query ?? {},
        scope: {
            resolve: () => ({ projectConfig: { http: { jwtSecret: 'x' } } }),
        },
        session: asked.session,
    } as unknown as MedusaRequest;
    const response = responseDouble();
    const next = vi.fn();
    const error: unknown = await guard(
        request,
        response as unknown as MedusaResponse,
        next,
    ).then(
        () => null,
        (error: unknown) => error,
    );
    return { error, passed: next.mock.calls.length === 1, response };
}

function answerTo(error: unknown) {
    const response = responseDouble();
    const log = { error: vi.fn(), info: vi.fn() };
    answerError(
        error,
        { scope: { resolve: () => log } } as unknown as MedusaRequest,
        response as unknown as MedusaResponse,
        vi.fn(),
    );
    return { log, response };
}

beforeEach(() => {
    vi.resetAllMocks();
    doubles.applyLimits.mockResolvedValue(true);
    doubles.authenticate.mockImplementation(
        (_request: unknown, _response: unknown, next: () => void) => next(),
    );
    doubles.readToken.mockReturnValue(null);
    doubles.requireCustomer.mockResolvedValue({ customerId: 'cus_invented' });
    doubles.requireStaff.mockResolvedValue(PERSON);
    doubles.requireStaffSettingUp.mockResolvedValue(PERSON);
});

describe('the address', () => {
    it.each([
        ['GET', '/ADMIN/Orders'],
        ['HEAD', '/admin/orders'],
        ['GET', '//admin//orders'],
        ['GET', '/admin/orders/'],
    ])('reads %s %s as the list of orders', (method, path) => {
        expect(readVisit({ method, path }).rule?.address).toBe('/admin/orders');
    });

    it.each([
        '/admin/users/%6de',
        '/admin/%61pi-keys',
        '/admin/orders/one%2Fchanges',
        '/admin/orders/%zz',
    ])('finds no rule for %s, which two readers can read apart', (path) => {
        expect(readVisit({ method: 'GET', path }).rule).toBeNull();
    });

    it('does not look at the question part', async () => {
        const { passed } = await ask('GET', '/admin/orders?x=/admin/uploads', {
            auth: STAFF,
        });
        expect(passed).toBe(true);
    });
});

describe('an address without a rule', () => {
    it.each([
        ['GET', '/nothing'],
        ['GET', '/cloud/auth'],
        ['POST', '/hooks/payment/mollie'],
        ['GET', '/static/file.csv'],
        ['POST', '/auth/customer/emailpass'],
        ['POST', '/auth/customer/emailpass/register'],
        ['POST', '/store/carts'],
    ])('is not there for %s %s, also with the site key', async (...call) => {
        const { passed, response } = await ask(...call, { key: SITE_KEY });
        expect(passed).toBe(false);
        expect(response.sendStatus).toHaveBeenCalledWith(404);
    });

    it('is refused and logged under /admin', async () => {
        const { error, passed } = await ask('POST', '/admin/uploads', {
            auth: STAFF,
        });
        expect(passed).toBe(false);
        expect(answerTo(error).response.status).toHaveBeenCalledWith(403);
        expect(doubles.writeRefused).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ staffId: PERSON.id }),
            expect.objectContaining({
                action: 'address.open',
                details: {
                    address: '/admin/uploads',
                    method: 'POST',
                    problem: ProblemCode.NotAllowed,
                },
            }),
        );
    });

    it("writes no line when Medusa's own page reads it", async () => {
        const { error } = await ask('GET', '/admin/uploads', { auth: STAFF });
        expect(error).not.toBeNull();
        expect(doubles.writeRefused).not.toHaveBeenCalled();
    });

    it('lets the dashboard itself be served', async () => {
        expect((await ask('GET', '/app/orders')).passed).toBe(true);
        expect((await ask('GET', '/application')).passed).toBe(false);
    });
});

describe('the site key', () => {
    it.each(['/store/shop/menu', '/internal/photos', '/store/customers/me'])(
        'opens %s only when it is right',
        async (address) => {
            for (const key of [undefined, '', 'wrong']) {
                const { passed, response } = await ask('GET', address, { key });
                expect(passed).toBe(false);
                expect(response.sendStatus).toHaveBeenCalledWith(404);
            }
            const { passed } = await ask('GET', address, { key: SITE_KEY });
            expect(passed).toBe(true);
        },
    );
});

describe('staff', () => {
    it('gives the checked person to the limits', async () => {
        await ask('GET', '/admin/orders', { auth: STAFF });
        expect(doubles.applyLimits).toHaveBeenCalledWith(
            expect.objectContaining({ staffId: PERSON.id }),
        );
    });

    it('works from a page that was made for the same person', async () => {
        const { passed } = await ask('POST', '/admin/shop/orders/one/step', {
            auth: STAFF,
            pageOf: PERSON.id,
        });
        expect(passed).toBe(true);
    });

    it.each(['/admin/shop/settings/points', '/admin/product-tags'])(
        'does and logs nothing at %s for a page of somebody else',
        async (address) => {
            const { error, passed } = await ask('GET', address, {
                auth: STAFF,
                pageOf: 'staff_other',
            });
            expect(passed).toBe(false);
            expect(answerTo(error).response.status).toHaveBeenCalledWith(401);
            expect(doubles.requireStaff).not.toHaveBeenCalled();
            expect(doubles.writeRefused).not.toHaveBeenCalled();
        },
    );

    it('refuses an address of the owner', async () => {
        const { error, passed } = await ask('GET', '/admin/api-keys', {
            auth: STAFF,
        });
        expect(passed).toBe(false);
        expect(answerTo(error).response.json).toHaveBeenCalledWith({
            code: ProblemCode.NotAllowed,
            values: {},
        });
        expect(doubles.writeRefused).not.toHaveBeenCalled();
    });

    it('logs a refused own address, also when it only reads', async () => {
        await ask('GET', '/admin/shop/settings/points', { auth: STAFF });
        expect(doubles.writeRefused).toHaveBeenCalledOnce();
    });

    it('lets the owner in', async () => {
        doubles.requireStaff.mockResolvedValue({ ...PERSON, role: Role.Owner });
        const { passed } = await ask('GET', '/admin/api-keys', { auth: STAFF });
        expect(passed).toBe(true);
    });

    it('asks no second step only where it is set up', async () => {
        await ask('GET', '/admin/users/me', { auth: STAFF });
        expect(doubles.requireStaff).not.toHaveBeenCalled();
        expect(doubles.requireStaffSettingUp).toHaveBeenCalledOnce();
    });

    it('logs a view of personal data after the limits', async () => {
        await ask('GET', '/admin/orders/order_1', { auth: STAFF });
        expect(doubles.logView).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ subject: 'order_1' }),
        );
        doubles.logView.mockClear();
        doubles.applyLimits.mockResolvedValue(false);
        const { passed } = await ask('GET', '/admin/orders/order_1', {
            auth: STAFF,
        });
        expect(passed).toBe(false);
        expect(doubles.logView).not.toHaveBeenCalled();
    });

    it('refuses with 503 when the check cannot be done', async () => {
        doubles.requireStaff.mockRejectedValue(new Error('no database'));
        const { passed, response } = await ask('GET', '/admin/orders', {
            auth: STAFF,
        });
        expect(passed).toBe(false);
        expect(response.status).toHaveBeenCalledWith(503);
        expect(doubles.captureError).toHaveBeenCalledOnce();
    });
});

describe('a customer', () => {
    it.each(['/store/customers/me', '/store/customers/me/addresses'])(
        'with an old token reaches nothing on %s',
        async (address) => {
            doubles.requireCustomer.mockImplementation(async () =>
                throwUnauthorized(),
            );
            const { error, passed } = await ask('GET', address, {
                key: SITE_KEY,
            });
            expect(passed).toBe(false);
            expect(answerTo(error).response.status).toHaveBeenCalledWith(401);
        },
    );

    it("is read by Medusa's own check first", async () => {
        await ask('GET', '/store/customers/me', { key: SITE_KEY });
        const [first] = doubles.authenticate.mock.invocationCallOrder;
        const [second] = doubles.requireCustomer.mock.invocationCallOrder;
        expect(first).toBeLessThan(second ?? 0);
    });
});

describe('a page of a customer', () => {
    const CART = '/store/shop/cart/one/checkout';
    const OWN = '/store/customers/me';
    const signedIn = { customerId: 'cus_invented' };

    it.each([CART, OWN])(
        'is refused on %s to another customer, before it counts',
        async (address) => {
            doubles.readCustomer.mockResolvedValue(signedIn);
            const { error, passed, response } = await ask('GET', address, {
                auth: CUSTOMER,
                key: SITE_KEY,
                pageOf: 'cus_other',
            });
            expect(passed).toBe(false);
            expect(answerTo(error).response.json).toHaveBeenCalledWith({
                code: ProblemCode.ChangedMeanwhile,
                values: { at: null, person: null, start: null, state: null },
            });
            expect(doubles.applyLimits).not.toHaveBeenCalled();
            expect(response.set).not.toHaveBeenCalled();
        },
    );

    it.each([CART, OWN])('goes on for its own on %s', async (address) => {
        doubles.readCustomer.mockResolvedValue(signedIn);
        const { passed, response } = await ask('GET', address, {
            auth: CUSTOMER,
            key: SITE_KEY,
            pageOf: 'cus_invented',
        });
        expect(passed).toBe(true);
        expect(response.set).toHaveBeenCalledWith(
            'x-page-person',
            'cus_invented',
        );
    });

    it('goes on for a guest after signing out', async () => {
        doubles.readCustomer.mockResolvedValue(null);
        const { passed, response } = await ask('GET', CART, {
            key: SITE_KEY,
            pageOf: 'cus_invented',
        });
        expect(passed).toBe(true);
        expect(response.set).not.toHaveBeenCalled();
    });
});

describe('an address for a guest or a customer', () => {
    const CHECKOUT = '/store/shop/cart/one/checkout';

    async function whoIs(auth: AuthContext | undefined) {
        const answer = await ask('GET', CHECKOUT, { auth, key: SITE_KEY });
        const [[call] = []] = doubles.applyLimits.mock.calls;
        if (!call) {
            throw new Error('No limit was asked.');
        }
        return {
            auth: call.request.auth_context,
            customerId: call.customerId,
            passed: answer.passed,
        };
    }

    it('knows the customer', async () => {
        doubles.readCustomer.mockResolvedValue({ customerId: 'cus_invented' });
        expect(await whoIs(CUSTOMER)).toEqual({
            auth: CUSTOMER,
            customerId: 'cus_invented',
            passed: true,
        });
    });

    it.each([
        ['nobody', undefined],
        ['a session that ended elsewhere', CUSTOMER],
    ])('sees a guest in %s', async (_name, auth) => {
        doubles.readCustomer.mockResolvedValue(null);
        expect(await whoIs(auth)).toEqual({
            auth: undefined,
            customerId: undefined,
            passed: true,
        });
    });

    it('stays closed without the site key', async () => {
        expect((await ask('GET', CHECKOUT)).passed).toBe(false);
    });
});

describe('a new token for an old one', () => {
    const REFRESH = '/auth/token/refresh';

    it('is given to a person whose sign-in still counts', async () => {
        doubles.readToken.mockReturnValue(STAFF);
        expect((await ask('POST', REFRESH)).passed).toBe(true);
    });

    it('is refused after "sign out everywhere"', async () => {
        doubles.readToken.mockReturnValue(STAFF);
        doubles.requireStaffSettingUp.mockImplementation(async () =>
            throwUnauthorized(),
        );
        const { error, passed } = await ask('POST', REFRESH);
        expect(passed).toBe(false);
        expect(answerTo(error).response.status).toHaveBeenCalledWith(401);
    });

    it('is refused to every customer', async () => {
        doubles.readToken.mockReturnValue(CUSTOMER);
        const { passed } = await ask('POST', REFRESH, { key: SITE_KEY });
        expect(passed).toBe(false);
    });

    it('is not given for an old session', async () => {
        doubles.requireStaffSettingUp.mockImplementation(async () =>
            throwUnauthorized(),
        );
        const session = { auth_context: STAFF };
        await ask('POST', REFRESH, { session });
        expect(session).not.toHaveProperty('auth_context');
    });

    it('lets the second step be done before there is a person', async () => {
        doubles.readToken.mockReturnValue({ ...STAFF, actor_id: '' });
        const { passed } = await ask('POST', '/auth/mfa/challenges/one/verify');
        expect(passed).toBe(true);
        expect(doubles.requireStaffSettingUp).not.toHaveBeenCalled();
    });

    it('never stops signing out', async () => {
        doubles.requireStaffSettingUp.mockImplementation(async () =>
            throwUnauthorized(),
        );
        const { passed } = await ask('DELETE', '/auth/session', {
            session: { auth_context: STAFF },
        });
        expect(passed).toBe(true);
    });
});

describe('a report', () => {
    it.each([
        ['a customer', '/store/customers/me', SITE_KEY, 'cus_invented'],
        ['staff', '/admin/orders', undefined, PERSON.id],
    ])('knows %s by the id alone', async (_, address, key, id) => {
        await ask('GET', address, { auth: STAFF, key });
        expect(doubles.nameCaller).toHaveBeenCalledExactlyOnceWith(id);
    });

    it('believes the internet address of the site alone', async () => {
        await ask('GET', '/store/customers/me', { key: SITE_KEY });
        expect(doubles.forgetHeaders).not.toHaveBeenCalled();
        await ask('GET', '/admin/orders', { auth: STAFF });
        expect(doubles.forgetHeaders).toHaveBeenCalledOnce();
    });
});

describe('an error', () => {
    it('keeps the code of a problem and logs nothing of it', () => {
        const caught = (() => {
            try {
                return throwProblem(ProblemCode.InvalidEmail, {});
            } catch (error) {
                return error;
            }
        })();
        const { log, response } = answerTo(caught);
        expect(response.status).toHaveBeenCalledWith(400);
        expect(response.json).toHaveBeenCalledWith({
            code: ProblemCode.InvalidEmail,
            values: {},
        });
        expect(log.info).not.toHaveBeenCalled();
        expect(doubles.captureError).not.toHaveBeenCalled();
    });

    it('calls a lock that was not free busy', () => {
        const { response } = answerTo(
            new MedusaError(
                MedusaError.Types.CONFLICT,
                'Failed to acquire lock for key "cart"',
            ),
        );
        expect(response.status).toHaveBeenCalledWith(409);
        expect(response.json).toHaveBeenCalledWith({
            code: ProblemCode.Busy,
            values: {},
        });
    });

    it("leaves every other error to Medusa's own answer", () => {
        const { response } = answerTo(
            new MedusaError(MedusaError.Types.NOT_FOUND, 'Not there'),
        );
        expect(response.status).toHaveBeenCalledWith(404);
        expect(doubles.captureError).not.toHaveBeenCalled();
    });

    it('is reported when nobody expected it, and stays out of the log', () => {
        const fault = new Error('insert into customer: Noor');
        const { log, response } = answerTo(fault);
        expect(doubles.captureError).toHaveBeenCalledExactlyOnceWith(fault, {
            tag: 'api',
        });
        expect(log.error).not.toHaveBeenCalled();
        expect(response.status).toHaveBeenCalledWith(500);
        expect(JSON.stringify(response.json.mock.calls)).not.toContain('Noor');
    });

    it('keeps an address that is there already out of the log', () => {
        const { log, response } = answerTo(
            Object.assign(new Error('duplicate key'), {
                code: '23505',
                detail: 'Key (email)=(noor@example.test) already exists.',
                table: 'customer',
            }),
        );
        expect(response.status).toHaveBeenCalledWith(422);
        expect(log.info).not.toHaveBeenCalled();
        expect(doubles.captureError).not.toHaveBeenCalled();
    });

    it('answers a wrong encoding with 400', () => {
        const { response } = answerTo(new URIError('invented'));
        expect(response.sendStatus).toHaveBeenCalledWith(400);
    });
});

describe('the size and the raw text of a body', () => {
    function rule(address: Address, body?: Rule['body']): Rule {
        return { address, body, method: Method.Post, role: Access.Open };
    }

    it('is told to Medusa only for a rule that names it', () => {
        expect(
            bodyRoutes([
                rule('/one'),
                rule('/two', { sizeLimit: '3mb' }),
                rule('/three', { preserveRawBody: true }),
            ]),
        ).toEqual([
            {
                bodyParser: { sizeLimit: '3mb' },
                matcher: '/two',
                methods: ['POST'],
            },
            {
                bodyParser: { preserveRawBody: true },
                matcher: '/three',
                methods: ['POST'],
            },
        ]);
    });
});

describe('a refused sign-in', () => {
    it.each([
        [
            MedusaError.Types.UNAUTHORIZED,
            'Invalid email or password',
            'E-mailadres of wachtwoord klopt niet.',
        ],
        [
            MedusaError.Types.NOT_ALLOWED,
            'Invalid MFA challenge code',
            'Deze code klopt niet.',
        ],
    ])('of kind %s is told in Dutch', (type, text, dutch) => {
        const { response } = answerTo(new MedusaError(type, text));
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({ message: dutch }),
        );
    });
});

describe('a list of people', () => {
    it.each(['/admin/customers', '/admin/orders'])(
        'gives at most 100 at %s, and is logged',
        async (path) => {
            for (const [limit, passes] of [
                [undefined, true],
                ['100', true],
                ['101', false],
                [['1', '5000'], false],
            ] as const) {
                const { passed } = await ask('GET', path, {
                    auth: STAFF,
                    query: { limit },
                });
                expect(passed, String(limit)).toBe(passes);
            }
            expect(doubles.logView).toHaveBeenCalledTimes(2);
        },
    );

    it.each(['changes', 'line-items', 'preview'])(
        'logs who looks at the %s of an order',
        async (part) => {
            await ask('GET', `/admin/orders/order_1/${part}`, { auth: STAFF });
            expect(doubles.logView).toHaveBeenCalledWith(
                expect.anything(),
                expect.objectContaining({ subject: 'order_1' }),
            );
        },
    );
});
