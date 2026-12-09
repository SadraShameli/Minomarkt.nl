<?php

declare(strict_types=1);

namespace App\Core\Composition;

use App\Core\Bootable;
use App\Core\ServiceList;

final class ServicesModule extends Module
{
    public function __construct(private readonly GoogleComposition $google, private readonly PrintingComposition $printing)
    {
    }

    public function boot(): void
    {
        foreach (ServiceList::instances($this->google, $this->printing) as $service) {
            if ($service instanceof Bootable) {
                $service->boot();
            }
        }
    }
}
