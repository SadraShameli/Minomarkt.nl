<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

interface ChoosyTextPlace extends TextPlace
{
    public function obstacleTo(string $text): ?string;
}
