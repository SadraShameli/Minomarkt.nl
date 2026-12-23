<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

use App\Core\Bootable;

final class Facet implements Bootable
{
    public function boot(): void
    {
        add_filter('facetwp_is_main_query', static fn (): bool => false);
    }
}
