const OUTSIDE_PACKAGES =
    /^(?:@getbrevo\/brevo|@google-analytics\/data|@googleapis\/.+|algoliasearch|google-auth-library|grammy|lettermint|mollie-api-typescript)(?:\/.+)?$/;

const SENDS_NOTHING: ReadonlySet<string> = new Set([
    'grammy InputFile',
    'lettermint Webhook',
]);

const ERROR_REPORTS = /^@sentry\/(?:bun|nextjs)$/;
const START_OF_ERROR_REPORTS = 'init';

const OUTSIDE_ADDRESS =
    /^https:\/\/(?!(?:[^/]+\.)?example\.test(?:[/:]|$)|localhost(?:[/:]|$))/;

export function isOutsideImport(source: string, name: string): boolean {
    return (
        (OUTSIDE_PACKAGES.test(source) &&
            !SENDS_NOTHING.has(`${source} ${name}`)) ||
        (ERROR_REPORTS.test(source) && name === START_OF_ERROR_REPORTS)
    );
}

export function isOutsideAddress(text: string): boolean {
    return OUTSIDE_ADDRESS.test(text);
}
