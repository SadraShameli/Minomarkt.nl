<?php

declare(strict_types=1);

namespace App\ThirdParty\Sentry;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;

final class SentryService implements Bootable
{
    public function boot(): void
    {
        add_filter('wp_sentry_options', [$this, 'applyPhpOptions']);
        add_filter('wp_sentry_public_options', [$this, 'applyBrowserOptions']);
    }

    /**
     * @param object $options
     * @return object
     */
    public function applyPhpOptions(object $options): object
    {
        $sentry = OptionsRepository::instance()->sentry();

        if (!$sentry->isEnabled()) {
            return $options;
        }

        $env = $sentry->environment();
        if ($env !== '' && method_exists($options, 'setEnvironment')) {
            $options->setEnvironment($env);
        }

        $rate = $sentry->tracesSampleRate();
        if ($rate !== null && method_exists($options, 'setTracesSampleRate')) {
            $options->setTracesSampleRate($rate);
        }

        if (method_exists($options, 'setSendDefaultPii')) {
            $options->setSendDefaultPii($sentry->sendPii());
        }

        if (method_exists($options, 'setBeforeSendCallback')) {
            $options->setBeforeSendCallback(static function (\Sentry\Event $event): \Sentry\Event {
                $request = $event->getRequest();

                foreach (['url', 'query_string'] as $field) {
                    if (isset($request[$field]) && is_string($request[$field])) {
                        $request[$field] = self::redactToken($request[$field]);
                    }
                }

                $event->setRequest($request);

                return $event;
            });
        }

        return $options;
    }

    private static function redactToken(string $value): string
    {
        return (string) preg_replace('/((?:mino_auth|mino_email_link|mino_email_undo)=)[^&\s]+/i', '$1[redacted]', $value);
    }

    /**
     * @param array<string, mixed> $options
     * @return array<string, mixed>
     */
    public function applyBrowserOptions(array $options): array
    {
        $sentry = OptionsRepository::instance()->sentry();

        if (!$sentry->isEnabled()) {
            return $options;
        }

        $env = $sentry->environment();
        if ($env !== '') {
            $options['environment'] = $env;
        }

        $rate = $sentry->browserTracesSampleRate();
        if ($rate !== null) {
            $options['tracesSampleRate'] = $rate;
        }

        $sessionRate = $sentry->browserReplaysSessionRate();
        if ($sessionRate !== null) {
            $options['replaysSessionSampleRate'] = $sessionRate;
        }

        $errorRate = $sentry->browserReplaysErrorRate();
        if ($errorRate !== null) {
            $options['replaysOnErrorSampleRate'] = $errorRate;
        }

        return $options;
    }
}
