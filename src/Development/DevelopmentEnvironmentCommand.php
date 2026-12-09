<?php

declare(strict_types=1);

namespace App\Development;

enum DevelopmentEnvironmentCommand: string
{
    case Ensure = 'ensure';
    case Reset = 'reset';
    case Urls = 'urls';
    case HttpUrl = 'http-url';
    case ViteUrl = 'vite-url';
    case SiteUrl = 'site-url';
    case SiteHost = 'site-host';
    case LoopbackAddress = 'loopback-address';
    case VitePublicUrl = 'vite-public-url';
    case VitePath = 'vite-path';
}
