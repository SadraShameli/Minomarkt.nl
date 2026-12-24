<?php

declare(strict_types=1);

namespace App\Forms;

final readonly class FormEntryReceipt
{
    private function __construct(
        public ?FormSubmission $entry,
        public bool $isNew,
    ) {
    }

    public static function added(FormSubmission $entry): self
    {
        return new self($entry, true);
    }

    public static function repeated(FormSubmission $entry): self
    {
        return new self($entry, false);
    }

    public static function dropped(): self
    {
        return new self(null, false);
    }
}
