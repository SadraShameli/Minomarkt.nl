<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile;

final class MenuSyncBusy extends \RuntimeException
{
    public function __construct()
    {
        parent::__construct('Google-menukaart wordt al gesynchroniseerd. Probeer het later opnieuw.');
    }
}
