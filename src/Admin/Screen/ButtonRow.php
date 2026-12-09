<?php

declare(strict_types=1);

namespace App\Admin\Screen;

final readonly class ButtonRow
{
    /**
     * @param list<Button> $buttons
     */
    public function __construct(public array $buttons)
    {
        if ($buttons === [] || count($buttons) > ScreenEnvelope::MAX_BUTTONS_PER_ROW) {
            throw new \InvalidArgumentException(sprintf('A button row holds 1 to %d buttons, got %d.', ScreenEnvelope::MAX_BUTTONS_PER_ROW, count($buttons)));
        }
    }
}
