<?php

declare(strict_types=1);

namespace App\Admin\Screen;

final readonly class SelectOption
{
    public function __construct(
        public string $label,
        public ButtonTarget $target,
        public ?string $description = null,
    ) {
    }
}
