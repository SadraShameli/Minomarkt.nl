<?php

declare(strict_types=1);

namespace App\Forms;

final class SubmittedForm
{
    private static ?self $current = null;

    private function __construct(
        private readonly FormRequest $request,
        private readonly FormOutcome $outcome,
    ) {
    }

    public static function remember(FormRequest $request, FormOutcome $outcome): void
    {
        self::$current = new self($request, $outcome);
    }

    public static function outcome(FormKind $kind): ?FormOutcome
    {
        return self::$current?->request->kind === $kind ? self::$current->outcome : null;
    }

    public static function value(FormKind $kind, int $fieldId): string
    {
        return self::$current?->request->kind === $kind ? self::$current->request->values[$fieldId] ?? '' : '';
    }
}
