import { forEachPerson, optionsFor } from './shop.js';

export { setup } from './shop.js';

const CURRENT_SHOP_MS = 640;
const LONGEST_MS = CURRENT_SHOP_MS / 2;
const ROUNDS = 10;
const CARTS = [
    { lines: 1, name: '1 line' },
    { lines: 15, name: '15 lines' },
];
const STEPS = ['read', 'add', 'change', 'remove'];

export const options = optionsFor({
    longest: '5m',
    people: 10,
    thresholds: Object.fromEntries(
        CARTS.flatMap(({ name }) =>
            STEPS.map((step) => [
                `http_req_duration{name:${step} with ${name}}`,
                [`p(95)<${LONGEST_MS}`],
            ]),
        ),
    ),
});

function answersFor({ choiceGroups }) {
    return choiceGroups
        .filter(({ required, shownWhen }) => required && shownWhen === null)
        .map(({ choices, id, minimum }) => ({
            choiceIds: choices
                .filter(({ available, stock }) => available && stock !== 0)
                .slice(0, Math.max(1, minimum))
                .map((choice) => choice.id),
            groupId: id,
        }));
}

function findDishes(shop, count) {
    const dishes = shop
        .read('menu', '/menu')
        .json()
        .dishes.filter(
            ({ availability, onePerOrder, stock }) =>
                availability === 'available' && stock === null && !onePerOrder,
        );
    dishes.sort(
        (one, other) => answersFor(one).length - answersFor(other).length,
    );
    if (dishes.length < count) {
        throw new Error(
            `The menu needs ${count} dishes that anybody can order.`,
        );
    }
    return dishes.slice(0, count);
}

function lineOf(cart, { id }) {
    return cart.lines.find(({ dishId }) => dishId === id).id;
}

function measure(shop, { lines, name }, keyOf) {
    const [measured, ...others] = findDishes(shop, lines);
    const { cartId } = shop
        .send('new cart', '/cart', { body: { key: keyOf() } })
        .json();
    const change = (step, path, body = {}) =>
        shop
            .send(step, `/cart/${cartId}${path}`, {
                body: { ...body, key: keyOf() },
            })
            .json();
    const add = (step, dish) =>
        change(step, '/dishes', {
            choices: answersFor(dish),
            dishId: dish.id,
            pieces: 1,
        });

    for (const dish of others) {
        add('fill', dish);
    }
    for (let round = 0; round < ROUNDS; round += 1) {
        const line = lineOf(add(`add with ${name}`, measured), measured);
        shop.read(`read with ${name}`, `/cart/${cartId}`);
        change(`change with ${name}`, `/lines/${line}`, { pieces: 2 });
        shop.remove(`remove with ${name}`, `/cart/${cartId}/lines/${line}`, {
            body: { key: keyOf() },
        });
    }
}

export default forEachPerson((shop, person) => {
    const start = Date.now();
    let presses = 0;
    const keyOf = () => {
        presses += 1;
        return `druk-${start}-${person}-${presses}`;
    };
    for (const cart of CARTS) {
        measure(shop, cart, keyOf);
    }
});
