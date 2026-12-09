<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Screen\Screen;

interface ConfirmationScreenProvider
{
    public function confirmationScreen(ConfirmationClaim $claim, string $token): Screen;
}
