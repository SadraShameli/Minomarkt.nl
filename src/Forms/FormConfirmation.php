<?php

declare(strict_types=1);

namespace App\Forms;

use App\Pages\Drawing;

final readonly class FormConfirmation
{
    public function __construct(
        public string $text,
        public string $title = '',
        public ?Drawing $drawing = null,
        public bool $isPending = false,
    ) {
    }
}
