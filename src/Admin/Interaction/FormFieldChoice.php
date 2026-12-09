<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

final readonly class FormFieldChoice
{
    public function __construct(
        public string $value,
        public string $label,
    ) {
    }
}
