<?php

declare(strict_types=1);

namespace App\Product\Availability;

final class AvailabilityRestoreFailed extends \RuntimeException
{
    public function __construct(string $key)
    {
        parent::__construct(sprintf('Could not schedule availability restoration for %s.', $key));
    }
}
