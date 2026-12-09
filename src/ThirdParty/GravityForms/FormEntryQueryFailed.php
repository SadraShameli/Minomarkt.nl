<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

final class FormEntryQueryFailed extends \RuntimeException
{
    public function __construct(\WP_Error $error)
    {
        parent::__construct('Gravity Forms entry query failed: ' . $error->get_error_code());
    }
}
