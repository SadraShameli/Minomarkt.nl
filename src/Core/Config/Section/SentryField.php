<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

enum SentryField: string
{
    case Enabled = 'sentry_enabled';
    case Environment = 'sentry_env';
    case SendPii = 'sentry_send_pii';
    case PhpDsn = 'sentry_php_dsn';
    case TracesSampleRate = 'sentry_traces_sample_rate';
    case BrowserDsn = 'sentry_browser_dsn';
    case BrowserTracesSampleRate = 'sentry_browser_traces_sample_rate';
    case BrowserReplaysSessionRate = 'sentry_browser_replays_session_rate';
    case BrowserReplaysErrorRate = 'sentry_browser_replays_error_rate';
}
