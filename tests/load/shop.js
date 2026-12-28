import { check, fail, sleep } from 'k6';
import exec from 'k6/execution';
import http from 'k6/http';
import { Counter } from 'k6/metrics';

const TIME_TO_GET_READY = 5000;
const FIRST_SERVER_ERROR = 500;
const ADDRESSES_PER_BLOCK = 250;

export const PEOPLE = 50;

const finishedRounds = new Counter('finished_rounds');
const serverErrors = new Counter('server_errors');

http.setResponseCallback(http.expectedStatuses({ max: 499, min: 200 }));

function readSetting(name) {
    const value = __ENV[name];
    if (!value) {
        throw new Error(
            `${name} is missing. Start the shop with "bun run dev" and run this with "bun run test:load".`,
        );
    }
    return value;
}

if (readSetting('SHOP_MODE') === 'live') {
    throw new Error('A load test never runs on the live shop.');
}

const address = `${readSetting('MEDUSA_URL')}/store/shop`;
const siteKey = readSetting('SITE_KEY');
const publishableKey = readSetting('MEDUSA_PUBLISHABLE_KEY');

function visitorAddress(person) {
    const block = Math.floor(person / ADDRESSES_PER_BLOCK);
    return `10.50.${block}.${(person % ADDRESSES_PER_BLOCK) + 1}`;
}

function ask(method, name, path, { body, expected = [200], headers = {} }) {
    const response = http.request(
        method,
        `${address}${path}`,
        body === undefined ? null : JSON.stringify(body),
        {
            headers: {
                'content-type': 'application/json',
                'x-publishable-api-key': publishableKey,
                'x-site-key': siteKey,
                'x-visitor-ip': visitorAddress(exec.vu.idInTest),
                ...headers,
            },
            tags: { name },
        },
    );
    if (response.status === 0 || response.status >= FIRST_SERVER_ERROR) {
        serverErrors.add(1, { name });
    }
    const isExpected = check(response, {
        [`${name}: ${expected.join(' or ')}`]: ({ status }) =>
            expected.includes(status),
    });
    if (!isExpected) {
        fail(`${name} answers ${response.status}.`);
    }
    return response;
}

const shop = {
    read: (name, path, question = {}) => ask('GET', name, path, question),
    remove: (name, path, question = {}) => ask('DELETE', name, path, question),
    send: (name, path, question = {}) => ask('POST', name, path, question),
};

export function optionsFor({
    longest = '3m',
    people = PEOPLE,
    rounds = 1,
    thresholds = {},
} = {}) {
    return {
        scenarios: {
            people: {
                executor: 'per-vu-iterations',
                iterations: rounds,
                maxDuration: longest,
                vus: people,
            },
        },
        thresholds: {
            checks: ['rate==1'],
            finished_rounds: [`count==${people * rounds}`],
            http_req_failed: ['rate==0'],
            server_errors: ['count==0'],
            ...thresholds,
        },
    };
}

export function setup() {
    finishedRounds.add(0);
    serverErrors.add(0);
    return { startAt: Date.now() + TIME_TO_GET_READY };
}

export function forEachPerson(steps) {
    return ({ startAt }) => {
        if (exec.vu.iterationInScenario === 0) {
            sleep(Math.max(0, startAt - Date.now()) / 1000);
        }
        steps(shop, exec.vu.idInTest);
        finishedRounds.add(1);
    };
}
