<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Action\AdminActionExecutor;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionRegistry;
use App\Admin\Action\Availability\AvailabilityToggleInput;
use App\Admin\Screen\StockView;
use App\Product\Availability\AvailabilityCatalog;
use App\Product\Availability\AvailabilityTarget;

final class AvailabilityCommand extends AdminActionCommand
{
    private const LIST = 'list';

    private const OFF = 'off';

    private const ON = 'on';

    private const KEY_FLAG = 'key';

    /** @var list<string> */
    private const FIELDS = ['key', 'label', 'context', 'state'];

    protected string $name = 'mino availability';

    protected string $shortDesc = 'Voorraad op de website: "list [zoekterm]", "off <zoekterm>" of "on <zoekterm>" (of --key=p812 bij meerdere treffers).';

    public function __construct(
        AdminActionRegistry $actions,
        AdminActionExecutor $executor,
        private readonly AvailabilityCatalog $catalog,
    ) {
        parent::__construct($actions, $executor);
    }

    public function handle(array $args, array $assoc): void
    {
        $mode = $args[0] ?? self::LIST;
        $term = trim(implode(' ', array_slice($args, 1)));

        if ($mode === self::LIST) {
            $this->table($term !== '' ? $this->catalog->search($term) : $this->catalog->unavailable());

            return;
        }

        if (!in_array($mode, [self::OFF, self::ON], true)) {
            \WP_CLI::error(sprintf('Gebruik: wp %s %s|%s|%s [zoekterm] [--key=]', $this->name, self::LIST, self::OFF, self::ON));

            return;
        }

        $available = $mode === self::ON;
        $target = $this->resolve($term, (string) \WP_CLI\Utils\get_flag_value($assoc, self::KEY_FLAG, ''), $available);
        if ($target === null) {
            return;
        }

        $this->perform(AdminActionKey::AvailabilityToggle, AvailabilityToggleInput::forTarget($target, $available, StockView::unavailable()), $assoc);
    }

    private function resolve(string $term, string $key, bool $available): ?AvailabilityTarget
    {
        if ($key !== '') {
            $target = $this->catalog->findByKey($key);
            if ($target === null) {
                \WP_CLI::error(sprintf('Onbekende sleutel "%s". Zoek hem op met: wp %s list <zoekterm>', $key, $this->name));
            }

            return $target;
        }

        if ($term === '') {
            \WP_CLI::error('Geef een zoekterm of --key=<sleutel>.');

            return null;
        }

        $matches = $this->catalog->search($term, !$available);
        if (count($matches) === 1) {
            return $matches[0];
        }

        if ($matches === []) {
            \WP_CLI::error(sprintf('Niets gevonden voor "%s" dat nu %s staat.', $term, $available ? 'uit' : 'aan'));

            return null;
        }

        $this->table($matches);
        \WP_CLI::error('Meerdere treffers: kies er één met --key=<sleutel>.');

        return null;
    }

    /**
     * @param list<AvailabilityTarget> $targets
     */
    private function table(array $targets): void
    {
        if ($targets === []) {
            \WP_CLI::log('Niets gevonden.');

            return;
        }

        \WP_CLI\Utils\format_items('table', array_map(static fn (AvailabilityTarget $target): array => [
            'key' => $target->key(),
            'label' => $target->label,
            'context' => $target->context,
            'state' => $target->available ? 'aan' : 'uit',
        ], $targets), self::FIELDS);
    }
}
