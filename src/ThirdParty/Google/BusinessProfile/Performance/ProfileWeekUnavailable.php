<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Performance;

final class ProfileWeekUnavailable extends \RuntimeException
{
    public function __construct()
    {
        parent::__construct('Google heeft nog geen volledige week aan profielcijfers.');
    }
}
