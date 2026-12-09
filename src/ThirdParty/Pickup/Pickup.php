<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

use App\Core\Bootable;

final class Pickup implements Bootable
{
    public function boot(): void
    {
        $engine = new SlotEngine();
        (new SlotPicker($engine))->boot();
        (new SlotValidator($engine))->boot();
    }
}
