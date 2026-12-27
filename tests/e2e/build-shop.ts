import { REPORTS_DSN } from './fixtures/own-programs.ts';

const build = Bun.spawn(['bun', 'run', 'build'], {
    env: {
        ...process.env,
        NEXT_PUBLIC_SENTRY_DSN: REPORTS_DSN,
        SENTRY_AUTH_TOKEN: '',
    },
    stdio: ['inherit', 'inherit', 'inherit'],
});

process.exitCode = await build.exited;
