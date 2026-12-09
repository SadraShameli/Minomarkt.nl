import React from 'react';
import { __ } from '@wordpress/i18n';
import { createInterpolateElement } from '@wordpress/element';
import Button from '../button';
import Notice from '../notices/notice';
import ConfigValues from '../../es6/config-values';
export default function LighthouseReportFooter() {
	const isMember = ConfigValues.get('is_member', 'admin') === '1';

	if (isMember) {
		return null;
	}
	return (
		<div className="wds-vertical-tab-section sui-box">
			<div id="wds-lighthouse-report-upsell-notice">
				<Notice
					type="purple"
					message={createInterpolateElement(
						__(
							'Upgrade to Pro to schedule automated tests and send white label email reports directly to your clients. Never miss a beat with your search engine optimization.<br/> <a/>',
							'wds'
						),
						{
							br: <br />,
							a: (
								<Button
									target="_blank"
									color="purple"
									text={__(
										'Unlock now with Pro',
										'wds'
									)}
									href="https://wpmudev.com/project/smartcrawl-wordpress-seo/?utm_source=smartcrawl&utm_medium=plugin&utm_campaign=smartcrawl_lighthouse_report_upsell_notice"
								/>
							),
						}
					)}
				/>
			</div>
		</div>
	);
}
