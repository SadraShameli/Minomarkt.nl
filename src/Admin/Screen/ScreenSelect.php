<?php

declare(strict_types=1);

namespace App\Admin\Screen;

final readonly class ScreenSelect
{
    /**
     * @param list<SelectOption> $options
     */
    public function __construct(
        public string $placeholder,
        public array $options,
    ) {
        if ($options === [] || count($options) > ScreenEnvelope::MAX_SELECT_OPTIONS) {
            throw new \InvalidArgumentException(sprintf('A select holds 1 to %d options, got %d.', ScreenEnvelope::MAX_SELECT_OPTIONS, count($options)));
        }
    }
}
