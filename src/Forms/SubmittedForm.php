<?php

declare(strict_types=1);

namespace App\Forms;

use App\ThirdParty\Newsletter\SignupStatus;

final class SubmittedForm
{
    public const string PARAMETER = 'mino_verzonden';

    private const string WAITING = '-wacht';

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
        return self::$current?->request->kind === $kind ? self::$current->outcome : self::fromAddress($kind);
    }

    public static function keyOf(FormKind $kind, FormConfirmation $confirmation): string
    {
        return $kind->value . ($confirmation == $kind->definition()->confirmation() ? '' : self::WAITING);
    }

    private static function fromAddress(FormKind $kind): ?FormOutcome
    {
        return match ($_GET[self::PARAMETER] ?? null) {
            (string) $kind->value => FormOutcome::sent($kind->definition()->confirmation()),
            $kind->value . self::WAITING => SignupStatus::Pending->outcome(),
            default => null,
        };
    }

    public static function value(FormKind $kind, int $fieldId): string
    {
        return self::$current?->request->kind === $kind ? self::$current->request->values[$fieldId] ?? '' : '';
    }
}
