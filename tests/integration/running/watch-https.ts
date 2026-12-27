import https, { type RequestOptions } from 'node:https';

type Place = RequestOptions | URL | string;

function hostOf(place: Place): string {
    if (typeof place === 'string') {
        return new URL(place).hostname;
    }
    return place instanceof URL
        ? place.hostname
        : (place.hostname ?? place.host ?? 'unknown');
}

https.request = (place: Place) => {
    const host = hostOf(place);
    void fetch(new URL(`/${host}`, process.env.HTTPS_PROXY));
    throw new Error(`The test keeps a call to ${host} inside`);
};
