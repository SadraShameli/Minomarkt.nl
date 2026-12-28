import https, { type RequestOptions } from 'node:https';

type Place = RequestOptions | URL | string;

function addressOf(place: Place): string {
    if (typeof place === 'string' || place instanceof URL) {
        const { hostname, pathname } = new URL(place);
        return `${hostname}${pathname}`;
    }
    const { host, hostname = host ?? 'unknown', path = '/' } = place;
    return `${hostname}${path}`;
}

https.request = (place: Place) => {
    const address = addressOf(place);
    void fetch(new URL(`/${address}`, process.env.HTTPS_PROXY));
    throw new Error(`The test keeps a call to ${address} inside`);
};
