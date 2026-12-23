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
        public string $message = '',
        public array $errors = [],
        public string $redirectUrl = '',
    ) {
    }

    public static function sent(string $confirmation, string $redirectUrl): self
    {
        return new self(FormOutcomeStatus::Sent, message: $confirmation, redirectUrl: $redirectUrl);
    }

    /**
     * @param array<int, string> $errors
     */
    public static function rejected(string $message, array $errors = []): self
    {
        return new self(FormOutcomeStatus::Rejected, $message, $errors);
    }
}
