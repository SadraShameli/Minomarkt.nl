import { forEachPerson, optionsFor } from './shop.js';

export { setup } from './shop.js';

interface Asked {
    readonly json: () => unknown;
}

interface Shop {
    readonly read: (name: string, path: string) => Asked;
    readonly send: (
        name: string,
        path: string,
        question: { readonly body: object },
    ) => Asked;
}

interface Dish {
    readonly availability: string;
    readonly choiceGroups: readonly { readonly required: boolean }[];
    readonly id: string;
    readonly preorder: object | null;
    readonly stock: number | null;
}

interface Time {
    readonly end: string;
    readonly start: string;
    readonly state: string;
}

interface Days {
    readonly days: readonly {
        readonly day: string;
        readonly times: readonly Time[];
    }[];
}

const LONGEST_OF_MOST = 'p(95)<320';
const PEOPLE = 10;
const ROUNDS = 3;
const MEASURED = ['status', 'pickup', 'details', 'place', 'order'];

export const options = optionsFor({
    people: PEOPLE,
    rounds: ROUNDS,
    thresholds: Object.fromEntries(
        MEASURED.map((name) => [
            `http_req_duration{name:${name}}`,
            [LONGEST_OF_MOST],
        ]),
    ),
});

let round = 0;

function plainDish(shop: Shop): Dish {
    const { dishes } = shop.read('menu', '/menu').json() as {
        readonly dishes: readonly Dish[];
    };
    const plain = dishes.find(
        ({ availability, choiceGroups, preorder, stock }) =>
            availability === 'available' &&
            preorder === null &&
            stock === null &&
            !choiceGroups.some(({ required }) => required),
    );
    if (plain === undefined) {
        throw new Error('The menu has no dish without a choice.');
    }
    return plain;
}

function freeTime(shop: Shop, cartId: string, turn: number) {
    const { days } = shop
        .read('pickup', `/pickup?cart=${cartId}`)
        .json() as Days;
    const free = days.flatMap(({ day, times }) =>
        times
            .filter(({ state }) => state === 'free')
            .map(({ end, start }) => ({ day, end, start })),
    );
    const time = free[turn % free.length];
    if (time === undefined) {
        throw new Error('There is no free pickup time.');
    }
    return time;
}

export default forEachPerson((shop: Shop, person: number) => {
    round += 1;
    const keyOf = (name: string): string =>
        `afrekenen-${Date.now()}-${person}-${round}-${name}`;
    shop.read('status', '/status');
    const { cartId } = shop
        .send('new cart', '/cart', { body: { key: keyOf('cart') } })
        .json() as { readonly cartId: string };
    shop.send('add dish', `/cart/${cartId}/dishes`, {
        body: {
            choices: [],
            dishId: plainDish(shop).id,
            key: keyOf('dish'),
            pieces: 1,
        },
    });
    const pickup = freeTime(shop, cartId, person * ROUNDS + round);
    const { amounts } = shop
        .send('details', `/cart/${cartId}/details`, {
            body: {
                details: {
                    firstName: 'Verzonnen',
                    phone: `06${String(13_000_000 + person)}`,
                    pickup,
                    way: 'cash',
                },
                key: keyOf('details'),
            },
        })
        .json() as {
        readonly amounts: { readonly total: { readonly netCents: number } };
    };
    const placed = shop
        .send('place', `/cart/${cartId}/place`, {
            body: {
                agreedChanges: [],
                cardToken: null,
                expectedTotalCents: amounts.total.netCents,
                key: keyOf('place'),
                measuring: null,
                method: null,
                orderPass: null,
                origin: { detail: '', source: 'direct' },
                pickup,
                pickupConfirmed: true,
                way: 'cash',
            },
        })
        .json() as { readonly address: string; readonly number: string };
    const [, key = ''] = placed.address.split('?key=');
    shop.read('order', `/orders/${placed.number}?key=${key}`);
});
