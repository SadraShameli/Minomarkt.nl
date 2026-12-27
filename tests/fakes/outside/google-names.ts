import type { withRedis } from '@minomarkt/observability/redis';

export type UseRedis = <Result>(
    work: Parameters<typeof withRedis<Result>>[1],
) => Promise<Result>;

export const PRETEND_CODE = 'pretend';
export const LEFT_OUT = '~';

export const PRETEND_MENU = 'pretend-google:menu';
export const PRETEND_PRODUCTS = 'pretend-google:products';
export const PRETEND_REFUSALS = 'pretend-google:refusals';
