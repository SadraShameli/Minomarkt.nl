import { check, fail, sleep } from 'k6';
import exec from 'k6/execution';

import { forEachPerson, optionsFor } from './shop.js';

export { setup } from './shop.js';

const TIME_TO_FILL_CARTS = 60_000;
const DONE = 200;
const REFUSED = 409;
const SCARCE = 'verzonnen-druk';
const OF_A_TEST = 'verzonnen-';
const TIME_IS_FULL = ['time_full'];
const DISH_IS_GONE = ['not_enough_stock', 'dish_off'];

export const options = optionsFor({
    longest: '5m',
    thresholds: { 'http_req_duration{name:place}': ['max<45000'] },
});

function choosePlainDish(dishes, isWanted) {
    return dishes.find(
        (dish) =>
            dish.availability === 'available' &&
            dish.preorder === null &&
            dish.choiceGroups.every(({ required }) => !required) &&
            isWanted(dish),
    );
}

function chooseDishes(shop) {
    const { dishes } = shop.read('menu', '/menu').json();
    const plenty = choosePlainDish(
        dishes,
        ({ address, stock }) =>
            stock === null && !address.startsWith(OF_A_TEST),
    );
    const scarce = choosePlainDish(
        dishes,
        ({ address, stock }) => address === SCARCE && stock > 0,
    );
    if (!plenty || !scarce) {
        fail(
            'The menu needs a dish with few portions. Run fill-stock.ts first.',
        );
    }
    return { plenty, scarce };
}

function chooseTime(shop, cartId, wantsBusyTime, person) {
    const { days } = shop.read('pickup', `/pickup?cart=${cartId}`).json();
    const free = days.flatMap(({ day, times }) =>
        times
            .filter(({ state }) => state === 'free')
            .map(({ end, start }) => ({ day, end, start })),
    );
    if (free.length < 2) {
        fail('The shop needs at least two free pickup times.');
    }
    const busiest = free.length - 1;
    return free[wantsBusyTime ? busiest : person % busiest];
}

function fillCart(shop, person, keyOf) {
    const wantsBusyTime = Math.floor(person / 2) % 2 === 0;
    const { plenty, scarce } = chooseDishes(shop);
    const { cartId } = shop
        .send('new cart', '/cart', { body: { key: keyOf('cart') } })
        .json();
    shop.send('add dish', `/cart/${cartId}/dishes`, {
        body: {
            choices: [],
            dishId: wantsBusyTime ? plenty.id : scarce.id,
            key: keyOf('dish'),
            pieces: 1,
        },
    });
    const pickup = chooseTime(shop, cartId, wantsBusyTime, person);
    const way = person % 2 === 0 ? 'online' : 'cash';
    const method = way === 'online' ? 'ideal' : null;
    const cart = shop
        .send('details', `/cart/${cartId}/details`, {
            body: {
                details: {
                    email: `${keyOf('klant')}@example.test`,
                    firstName: 'Verzonnen',
                    lastName: 'Klant',
                    method,
                    phone: `06${String(12_000_000 + person)}`,
                    pickup,
                    way,
                },
                key: keyOf('details'),
            },
        })
        .json();
    return {
        cartId,
        refusals: wantsBusyTime ? TIME_IS_FULL : DISH_IS_GONE,
        order: {
            agreedChanges: [],
            cardToken: null,
            expectedTotalCents: cart.amounts.total.netCents,
            key: keyOf('place'),
            measuring: null,
            method,
            orderPass: null,
            origin: { detail: '', source: 'direct' },
            pickup,
            pickupConfirmed: true,
            way,
        },
    };
}

function isRight(answer, rules) {
    if (!check(answer, rules)) {
        fail(`This order went wrong: ${Object.keys(rules).join(', ')}.`);
    }
}

function placeOrder(shop, { cartId, order, refusals }) {
    const place = () =>
        shop.send('place', `/cart/${cartId}/place`, {
            body: order,
            expected: [DONE, REFUSED],
        });
    const first = place();
    if (first.status === REFUSED) {
        isRight(first.json(), {
            'refused only for what is full or gone': ({ code }) =>
                refusals.includes(code),
        });
        return;
    }
    const placed = first.json();
    isRight(placed, {
        'an online order can be paid': ({ payAddress }) =>
            (payAddress !== null) === (order.way === 'online'),
    });
    const again = place();
    isRight(again, {
        'pressing twice gives the same order': (answer) =>
            answer.status === DONE && answer.json().orderId === placed.orderId,
    });
    const [, key] = placed.address.split('?code=', 2);
    const seen = shop
        .read('order', `/orders/${placed.number}?key=${key}`)
        .json();
    isRight(seen, {
        'the order is on its own page': ({ number }) =>
            number === placed.number,
    });
}

export default forEachPerson((shop, person) => {
    const { startTime } = exec.scenario;
    const keyOf = (name) => `druk-${startTime}-${person}-${name}`;
    const filled = fillCart(shop, person, keyOf);
    sleep(Math.max(0, startTime + TIME_TO_FILL_CARTS - Date.now()) / 1000);
    placeOrder(shop, filled);
});
