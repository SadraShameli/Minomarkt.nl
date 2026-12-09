import React from 'react';
import { __ } from '@wordpress/i18n';
import { createInterpolateElement } from '@wordpress/element';
import ConfigsHubSyncLink from './configs-hub-sync-link';
import Notice from '../notices/notice';
import ConfigValues from '../../es6/config-values';

export default function ConfigsFooter({ onClick }) {
	const isMember = ConfigValues.get('is_member', 'config');

	if (isMember) {
		return <ConfigsHubSyncLink onClick={onClick} />;
	}

	return (
		<Notice
			type="purple"
			message={createInterpolateElement(
				__(
					'Tired of saving, downloading and uploading your configs across your sites? WPMU DEV members use The Hub to easily apply configs to multiple sites at once… Unlock now with Pro!<br/> <a>Try The Hub</a>',
					'wds'
				),
				{
					br: <br />,
					a: (
						<a
							target="_blank"
							className="sui-button sui-button-purple"
							href="https://wpmudev.com/project/smartcrawl-wordpress-seo/?utm_source=smartcrawl&utm_medium=plugin&utm_campaign=smartcrawl_configs_upsell_notice"
							rel="noreferrer"
						>
							{__('Try The Hub', 'wds')}
						</a>
					),
				}
			)}
		/>
	);
}
