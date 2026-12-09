<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

enum UserField: string
{
    case Email = 'email';
    case GivenName = 'first_name';
    case FamilyName = 'last_name';

    public function read(\NextendSocialUser $user): string
    {
        $value = $user->getAuthUserData($this->value);

        return is_string($value) ? sanitize_text_field($value) : '';
    }
}
