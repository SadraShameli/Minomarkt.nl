<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile;

use App\ThirdParty\Google\Http\GoogleTransport;
use App\ThirdParty\Google\Http\GoogleRequestFailed;
use App\ThirdParty\Google\OAuth\AccessTokenProvider;
use App\Core\Config\Section\GoogleBusinessProfileOptions;
use App\ThirdParty\Google\BusinessProfile\Payload\FoodMenus;

final readonly class GoogleMenuClient implements FoodMenuGateway
{
    public function __construct(
        private GoogleBusinessProfileOptions $options,
        private GoogleTransport $transport,
        private AccessTokenProvider $tokens,
    ) {
    }

    public function publish(FoodMenus $menus): void
    {
        $token = $this->tokens->token();
        $location = $this->transport->send(MenuOperation::ReadEligibility, MenuOperation::ReadEligibility->url($this->options), accessToken: $token);
        $metadata = $location->body['metadata'] ?? null;
        if (($location->body['name'] ?? null) !== $this->options->locationName() || !is_array($metadata) || ($metadata['canHaveFoodMenus'] ?? false) !== true) {
            throw new MenuValidationFailed('de locatie is niet geschikt voor een Google-menukaart.');
        }

        $existing = $this->transport->send(MenuOperation::ReadMenus, MenuOperation::ReadMenus->url($this->options), accessToken: $token);
        $currentMenus = $existing->body['menus'] ?? [];
        if (($existing->body['name'] ?? null) !== $menus->name || !is_array($currentMenus) || !array_is_list($currentMenus)) {
            throw new GoogleRequestFailed(MenuOperation::ReadMenus, $existing->status, invalidResponse: true);
        }
        if (count($currentMenus) > 1) {
            throw new MenuValidationFailed('Google bevat meerdere menukaarten. Controleer deze eerst handmatig.');
        }
        foreach ($currentMenus as $current) {
            $source = is_array($current) ? ($current['sourceUrl'] ?? null) : null;
            if (!is_string($source) || untrailingslashit($source) !== untrailingslashit($menus->menu->sourceUrl)) {
                throw new MenuValidationFailed('de bestaande Google-menukaart heeft een andere bron-URL. Controleer deze eerst handmatig.');
            }
        }

        $response = $this->transport->send(MenuOperation::UpdateMenus, MenuOperation::UpdateMenus->url($this->options), $menus, accessToken: $token);
        if (($response->body['name'] ?? null) !== $menus->name || !is_array($response->body['menus'] ?? null) || count($response->body['menus']) !== 1) {
            throw new GoogleRequestFailed(MenuOperation::UpdateMenus, $response->status, invalidResponse: true);
        }
    }
}
