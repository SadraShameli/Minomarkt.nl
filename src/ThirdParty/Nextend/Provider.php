<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

enum Provider: string
{
    case Google = 'google';

    public function instance(): ?\NextendSocialProviderGoogle
    {
        if (!class_exists(\NextendSocialLogin::class, false)) {
            return null;
        }
        $provider = \NextendSocialLogin::$providers[$this->value] ?? null;

        return $provider instanceof \NextendSocialProviderGoogle ? $provider : null;
    }
}
