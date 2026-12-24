<?php

declare(strict_types=1);

namespace App\ThirdParty\Sentry;

use Sentry\SentrySdk;
use Sentry\Tracing\Span;
use Sentry\Tracing\SpanContext;

final class SentryTrace
{
    public static function isRecording(): bool
    {
        return class_exists(SentrySdk::class, false) && SentrySdk::getCurrentHub()->getTransaction()?->getSampled() === true;
    }

    /**
     * @template T
     * @param \Closure(): T $work
     * @return T
     */
    public static function measure(SentryOperation $operation, \Closure $work): mixed
    {
        $span = self::open($operation);
        try {
            return $work();
        } finally {
            $span?->finish();
        }
    }

    public static function open(SentryOperation $operation): ?Span
    {
        if (!self::isRecording()) {
            return null;
        }

        $context = new SpanContext();
        $context->setOp($operation->value);
        $context->setDescription($operation->value);

        return SentrySdk::getCurrentHub()->getSpan()?->startChild($context);
    }
}
