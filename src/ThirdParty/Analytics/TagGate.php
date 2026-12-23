<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\Consent\ConsentChoice;
use App\Consent\ConsentKind;
use App\Consent\ConsentService;

final class TagGate
{
    private const string SCRIPT = __DIR__ . '/tag-gate.js';

    private const string PAGE_NUMBER = '_paged';

    private const array PAGE_PARAMETERS = ['s', self::PAGE_NUMBER];

    public static function script(): string
    {
        $settings = wp_json_encode([
            'cookie' => ConsentChoice::COOKIE,
            'version' => (string) ConsentChoice::VERSION,
            'separator' => ConsentChoice::SEPARATOR,
            'earlierRefusal' => ConsentChoice::EARLIER_COOKIE . '=' . ConsentChoice::EARLIER_REFUSAL,
            'statisticsCookies' => ConsentService::cookieNames(ConsentKind::Statistics),
            'measurementId' => Ga4Credentials::measurementId(),
            'secretParameters' => SecretAddress::parameters(),
            'pageNumber' => self::PAGE_NUMBER,
            'pageParameters' => self::PAGE_PARAMETERS,
        ], JSON_THROW_ON_ERROR | JSON_HEX_TAG);

        return sprintf("\nwindow.minoTagSettings=%s;\n%s", $settings, (string) file_get_contents(self::SCRIPT));
    }
}
