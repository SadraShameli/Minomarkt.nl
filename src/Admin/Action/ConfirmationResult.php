<?php

declare(strict_types=1);

namespace App\Admin\Action;

final readonly class ConfirmationResult
{
    private function __construct(
        public bool $success,
        public ?ConfirmationClaim $claim,
        public ?ConfirmationOutcome $outcome,
    ) {
    }

    public static function ok(ConfirmationClaim $claim): self
    {
        return new self(true, $claim, ConfirmationOutcome::Consumed);
    }

    public static function failed(ConfirmationOutcome $outcome, ?ConfirmationClaim $claim = null): self
    {
        return new self(false, $claim, $outcome);
    }

    public function isConsumed(): bool
    {
        return $this->success;
    }
}
