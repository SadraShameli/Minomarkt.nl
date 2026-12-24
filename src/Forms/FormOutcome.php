<?php

declare(strict_types=1);

namespace App\Forms;

use App\Core\Feedback\FormReplyStatus;

final readonly class FormOutcome
{
    /**
     * @param array<int, string> $errors
     */
    private function __construct(
        public FormReplyStatus $status,
        public ?FormConfirmation $confirmation = null,
        public string $message = '',
        public array $errors = [],
    ) {
    }

    public static function sent(FormConfirmation $confirmation): self
    {
        return new self(FormReplyStatus::Sent, $confirmation);
    }

    /**
     * @param array<int, string> $errors
     */
    public static function rejected(string $message, array $errors = []): self
    {
        return new self(FormReplyStatus::Rejected, message: $message, errors: $errors);
    }
}
