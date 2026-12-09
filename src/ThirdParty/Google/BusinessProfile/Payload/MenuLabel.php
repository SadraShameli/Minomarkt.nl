<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Payload;

use App\ThirdParty\Google\Payload\GooglePayload;
use App\Helpers\HtmlText;
use App\ThirdParty\Google\BusinessProfile\MenuValidationFailed;

final readonly class MenuLabel extends GooglePayload
{
    private const int MAX_NAME_LENGTH = 140;

    private const int MAX_DESCRIPTION_LENGTH = 1000;

    private const string LANGUAGE_CODE = 'nl';

    public string $displayName;

    public string $description;

    public function __construct(string $displayName, string $description = '')
    {
        $this->displayName = mb_substr(HtmlText::plain($displayName), 0, self::MAX_NAME_LENGTH);
        $this->description = mb_substr(HtmlText::plain($description), 0, self::MAX_DESCRIPTION_LENGTH);

        if ($this->displayName === '') {
            throw new MenuValidationFailed('een menu, categorie of product heeft geen naam.');
        }
    }

    public static function pricedItem(string $name, string $choice, string $description): self
    {
        if ($choice === '') {
            return new self($name, $description);
        }
        $suffix = ' (' . HtmlText::plain($choice) . ')';
        $available = self::MAX_NAME_LENGTH - mb_strlen($suffix);
        if ($available < 1) {
            throw new MenuValidationFailed('de optienamen van een product zijn te lang voor een Google-menu-item.');
        }

        return new self(mb_substr(HtmlText::plain($name), 0, $available) . $suffix, $description);
    }

    /**
     * @return array{displayName: string, description: string, languageCode: string}
     */
    public function jsonSerialize(): array
    {
        return [
            'displayName' => $this->displayName,
            'description' => $this->description,
            'languageCode' => self::LANGUAGE_CODE,
        ];
    }
}
