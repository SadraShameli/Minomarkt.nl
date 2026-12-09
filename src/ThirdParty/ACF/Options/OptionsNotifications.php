<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Options;

use App\Admin\Actor\AdminRole;
use App\Core\Config\Section\FormEntryOptions;
use App\Helpers\SecretCipher;
use App\Notification\NotificationEvent;
use App\ThirdParty\ACF\Base\BaseOptions;
use App\ThirdParty\ACF\Reusable\EncryptedField;
use App\ThirdParty\Notifications\Chat\ChatPlatform;

final class OptionsNotifications extends BaseOptions
{
    public const FIELD_BOT_TOKEN = 'field_mino_notifications_bot_token';

    public const FIELD_SECRET_TOKEN = 'field_mino_notifications_secret_token';

    private const FIELD_ENTRY_FORMS = 'field_mino_notifications_entry_forms';

    public const GROUP = 'notifications';

    public const ADMINISTRATORS = 'administrators';

    public const ADMINISTRATOR_NAME = 'name';

    public const ADMINISTRATOR_ROLE = 'role';

    public const ADMINISTRATOR_ACCOUNTS = 'accounts';

    public const ACCOUNT_PLATFORM = 'platform';

    public const ACCOUNT_EXTERNAL_ID = 'external_id';

    public static string $pageTitle = 'Notificaties';

    public static string $menuTitle = 'Notificaties';

    public static string $menuSlug = 'notificaties';

    protected bool $isMain = false;

    public function __construct()
    {
        parent::__construct();

        EncryptedField::register(self::FIELD_BOT_TOKEN);
        EncryptedField::register(self::FIELD_SECRET_TOKEN);
        add_action('admin_notices', self::renderUnreadableSecretsNotice(...));
        add_filter('acf/load_field/key=' . self::FIELD_ENTRY_FORMS, self::entryFormChoices(...));
    }

    protected function getParentSlug(): string
    {
        return OptionsGeneral::$menuSlug;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addGroup(self::GROUP, ['label' => 'Notificaties'])
            ->addRepeater('channels', [
                'label' => 'Kanalen',
                'button_label' => 'Kanaal toevoegen',
                'layout' => 'block',
                'min' => 0,
            ])
            ->addSelect('type', [
                'label' => 'Type',
                'choices' => ChatPlatform::choices(),
                'default_value' => ChatPlatform::Telegram->value,
                'allow_null' => 0,
                'return_format' => 'value',
            ])
            ->addTrueFalse('enabled', [
                'label' => 'Inschakelen',
                'ui' => 1,
                'default_value' => 1,
            ])
            ->addPassword('bot_token', [
                'label' => 'Bot token',
                'instructions' => 'Laat leeg om de huidige token te behouden.',
                'conditional_logic' => self::enabledOn(ChatPlatform::Telegram),
            ])
            ->setCustomKey(self::FIELD_BOT_TOKEN)
            ->addRepeater('recipients', [
                'label' => 'Ontvangers (Chat ID\'s)',
                'button_label' => 'Ontvanger toevoegen',
                'layout' => 'table',
                'min' => 1,
                'conditional_logic' => self::enabledOn(ChatPlatform::Telegram),
            ])
            ->addText('label', ['label' => 'Label'])
            ->addText('chat_id', ['label' => 'Chat ID'])
            ->addTrueFalse('enabled', [
                'label' => 'Ingeschakeld',
                'ui' => 1,
                'default_value' => 1,
            ])
            ->endRepeater()
            ->addCheckbox('events', [
                'label' => 'Gebeurtenissen',
                'choices' => NotificationEvent::labels(),
                'default_value' => NotificationEvent::allValues(),
                'layout' => 'vertical',
                'conditional_logic' => [[
                    ['field' => 'enabled', 'operator' => '==', 'value' => '1'],
                ]],
            ])
            ->addPassword('secret_token', [
                'label' => 'Webhook secret',
                'instructions' => 'Automatisch gegenereerd bij opslaan. Niet handmatig bewerken.',
                'readonly' => 1,
                'wrapper' => ['width' => '50'],
                'conditional_logic' => self::enabledOn(ChatPlatform::Telegram),
            ])
            ->setCustomKey(self::FIELD_SECRET_TOKEN)
            ->addText('webhook_base_url', [
                'label' => 'Webhook basis-URL (lokaal testen)',
                'instructions' => 'Alleen invullen voor lokale tests via ngrok / Cloudflare Tunnel. Bijv. https://abc123.ngrok-free.app. Leeg laten op productie.',
                'placeholder' => 'https://abc123.ngrok-free.app',
                'wrapper' => ['width' => '50'],
                'conditional_logic' => self::enabledOn(ChatPlatform::Telegram),
            ])
            ->addMessage(
                'webhook_status',
                '<em>De webhook wordt automatisch geregistreerd bij Telegram zodra je opslaat met een geldige bot token. Knoppen en /commando\'s werken daarna direct.</em>',
                [
                    'label' => 'Webhook',
                    'new_lines' => '',
                    'esc_html' => 0,
                    'conditional_logic' => self::enabledOn(ChatPlatform::Telegram),
                ],
            )
            ->endRepeater()
            ->addSelect(FormEntryOptions::FIELD_NAME, [
                'label' => 'Formulierinzendingen in de chat',
                'instructions' => 'Standaard zijn alle formulieren geselecteerd. Selecteer de formulieren waarvan gekoppelde beheerders inzendingen mogen bekijken. Eigenaren kunnen ze ook beheren. Nieuwe inzendingen van deze formulieren worden naar de ingestelde chats gestuurd. Leeg betekent geen toegang of chatmeldingen. De bestaande e-mailmeldingen blijven behouden.',
                'return_format' => 'value',
                'choices' => [],
                'multiple' => 1,
                'allow_null' => 1,
                'ui' => 1,
            ])
            ->setCustomKey(self::FIELD_ENTRY_FORMS)
            ->addRepeater(self::ADMINISTRATORS, [
                'label' => 'Beheerders',
                'instructions' => 'Eén rij per persoon. De rol geldt op elk gekoppeld chataccount, los van chats of groepen. Wie hier niet staat, heeft geen rechten.',
                'button_label' => 'Beheerder toevoegen',
                'layout' => 'block',
                'min' => 0,
            ])
            ->addText(self::ADMINISTRATOR_NAME, ['label' => 'Naam', 'wrapper' => ['width' => '50']])
            ->addSelect(self::ADMINISTRATOR_ROLE, [
                'label' => 'Rol',
                'choices' => AdminRole::choices(),
                'default_value' => AdminRole::Staff->value,
                'allow_null' => 0,
                'return_format' => 'value',
                'wrapper' => ['width' => '50'],
            ])
            ->addRepeater(self::ADMINISTRATOR_ACCOUNTS, [
                'label' => 'Chataccounts',
                'instructions' => 'Het numerieke gebruikers-ID per platform. Stuur de bot een privébericht om je ID te zien.',
                'button_label' => 'Account koppelen',
                'layout' => 'table',
                'min' => 1,
            ])
            ->addSelect(self::ACCOUNT_PLATFORM, [
                'label' => 'Platform',
                'choices' => ChatPlatform::choices(),
                'default_value' => ChatPlatform::Telegram->value,
                'allow_null' => 0,
                'return_format' => 'value',
            ])
            ->addText(self::ACCOUNT_EXTERNAL_ID, ['label' => 'Gebruikers-ID'])
            ->endRepeater()
            ->endRepeater()
            ->endGroup();
    }

    /**
     * @param array<string, mixed> $field
     * @return array<string, mixed>
     */
    public static function entryFormChoices(array $field): array
    {
        $choices = [];
        if (class_exists(\GFAPI::class)) {
            foreach (\GFAPI::get_forms() as $form) {
                $choices[(int) rgar($form, 'id')] = (string) rgar($form, 'title');
            }
        }
        $field['choices'] = $choices;
        $field['default_value'] = array_keys($choices);

        return $field;
    }

    public static function renderUnreadableSecretsNotice(): void
    {
        if (!current_user_can('manage_options')) {
            return;
        }

        if (self::isOwnScreen() && self::hasUnreadableSecrets()) {
            printf(
                '<div class="notice notice-warning"><p>%s</p></div>',
                esc_html__('Een opgeslagen bot-token of webhook-secret heeft een ongeldig versleuteld formaat of kan niet worden ontsleuteld. Vul de betreffende waarde opnieuw in.', 'minomarkt'),
            );
        }
    }

    private static function isOwnScreen(): bool
    {
        $screen = function_exists('get_current_screen') ? get_current_screen() : null;

        return $screen instanceof \WP_Screen && str_ends_with($screen->id, 'acf-options-' . static::$menuSlug);
    }

    private static function hasUnreadableSecrets(): bool
    {
        global $wpdb;

        $values = $wpdb->get_col($wpdb->prepare(
            "SELECT option_value FROM {$wpdb->options} WHERE option_name LIKE %s",
            $wpdb->esc_like('options_notifications_') . '%' . $wpdb->esc_like('token'),
        ));

        foreach ($values as $value) {
            if (is_string($value) && SecretCipher::isUnreadable($value)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @return list<list<array{field: string, operator: string, value: string}>>
     */
    private static function enabledOn(ChatPlatform $platform): array
    {
        return [[
            ['field' => 'type', 'operator' => '==', 'value' => $platform->value],
            ['field' => 'enabled', 'operator' => '==', 'value' => '1'],
        ]];
    }
}
