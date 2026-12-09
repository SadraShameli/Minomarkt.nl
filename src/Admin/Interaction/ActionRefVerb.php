<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

enum ActionRefVerb: string
{
    case Action = 'A';

    case Navigate = 'N';

    case Confirm = 'C';

    case Cancel = 'X';

    case Dismiss = 'D';

    public function marker(bool $fromOverlay): string
    {
        return $fromOverlay ? strtolower($this->value) : $this->value;
    }

    public static function fromMarker(string $marker): ?self
    {
        return self::tryFrom(strtoupper($marker));
    }

    public static function isOverlayMarker(string $marker): bool
    {
        return $marker !== '' && $marker !== strtoupper($marker);
    }
}
