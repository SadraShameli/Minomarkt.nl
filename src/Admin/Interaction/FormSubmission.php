<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Action\AdminActionKey;

final readonly class FormSubmission
{
    /**
     * @param array<string, string> $values
     */
    public function __construct(
        public AdminActionKey $action,
        public string $context,
        public array $values,
    ) {
    }

    public function value(string $key): string
    {
        return $this->values[$key] ?? '';
    }
}
