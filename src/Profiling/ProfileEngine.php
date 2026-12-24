<?php

declare(strict_types=1);

namespace App\Profiling;

interface ProfileEngine
{
    public function start(): void;

    public function stop(): ProfileMeasurement;
}
