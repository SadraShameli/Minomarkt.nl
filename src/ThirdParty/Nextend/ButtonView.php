<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

final readonly class ButtonView
{
    public function __construct(public string $url, public ButtonAction $action, public ButtonPlacement $placement)
    {
    }
}
