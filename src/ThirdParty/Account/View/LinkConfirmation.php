<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Core\Config\OptionsRepository;
use App\ThirdParty\Account\AccountFormGuard;
use Timber\Timber;

final readonly class LinkConfirmation
{
    public function __construct(
        private string $title,
        private string $text,
        private string $address,
        private string $button,
        private string $action,
        private string $explanation = '',
    ) {
    }

    public function render(): string
    {
        return (string) Timber::compile('components/account/link-confirm.twig', [
            'title' => $this->title,
            'text' => $this->text,
            'address' => $this->address,
            'explanation' => $this->explanation,
            'button' => $this->button,
            'fields' => AccountFormGuard::fields($this->action),
            'formUrl' => wc_get_page_permalink('myaccount'),
            'showPoints' => OptionsRepository::instance()->loyalty()->isEnabled(),
        ]);
    }
}
