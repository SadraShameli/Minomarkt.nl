<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\OAuth;

enum OAuthAction: string
{
    case Connect = 'mino_google_connect';

    case Callback = 'mino_google_callback';

    public function url(): string
    {
        return add_query_arg('action', $this->value, admin_url('admin-post.php'));
    }

    public function hook(): string
    {
        return 'admin_post_' . $this->value;
    }

    public static function settingsUrl(): string
    {
        return admin_url('admin.php?page=acf-options-google');
    }
}
