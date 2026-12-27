import type { NextConfig } from 'next';

type AfterBuild = NonNullable<
    NonNullable<NextConfig['compiler']>['runAfterProductionCompile']
>;

const NOTHING_SENT =
    'No source maps are made or sent to Sentry: SENTRY_AUTH_TOKEN, SENTRY_ORG or SENTRY_PROJECT is empty.';

function runAfterBuild(whole: NextConfig, work: AfterBuild): NextConfig {
    return {
        ...whole,
        compiler: { ...whole.compiler, runAfterProductionCompile: work },
    };
}

export async function withSourceMaps(whole: NextConfig): Promise<NextConfig> {
    const {
        NEXT_DEPLOYMENT_ID: release,
        SENTRY_AUTH_TOKEN: authToken,
        SENTRY_ORG: org,
        SENTRY_PROJECT: project,
    } = process.env;
    if (!authToken || !org || !project) {
        return runAfterBuild(whole, async () => console.info(NOTHING_SENT));
    }
    if (!release) {
        throw new Error('Source maps need the version in NEXT_DEPLOYMENT_ID');
    }
    const { withSentryConfig } = await import('@sentry/nextjs/config');
    const bare: NextConfig = {};
    const { compiler } = withSentryConfig(bare, {
        authToken,
        buildTimeInstrumentation: false,
        org,
        project,
        release: { name: release, setCommits: false },
        routeManifestInjection: false,
        sourcemaps: { delete: true },
        telemetry: false,
    });
    const sendAndDelete = compiler?.runAfterProductionCompile;
    if (sendAndDelete === undefined) {
        throw new Error('Sentry gave no work for after the build');
    }
    return {
        ...runAfterBuild(whole, sendAndDelete),
        productionBrowserSourceMaps: true,
        turbopack: { ...whole.turbopack, debugIds: true },
    };
}
