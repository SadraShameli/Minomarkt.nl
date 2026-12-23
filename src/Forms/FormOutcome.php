<?php

declare(strict_types=1);

namespace App\Forms;

final readonly class FormOutcome
{
    /**
     * @param array<int, string> $errors
     */
    private function __construct(
        public FormOutcomeStatus $status,
        public ?FormConfirmation $confirmation = null,
        public string $message = '',
        public array $errors = [],
    ) {
    }

    public static function sent(FormConfirmation $confirmation): self
    {
        return new self(FormOutcomeStatus::Sent, $confirmation);
    }

    /**
     * @param array<int, string> $errors
     */
    public static function rejected(string $message, array $errors = []): self
    {
        return new self(FormOutcomeStatus::Rejected, message: $message, errors: $errors);
    }
}
