import React from 'react';
import { __, sprintf } from '@wordpress/i18n';
import Button from '../../../components/button';
import TextInput from '../../../components/input-fields/text-input';
import { createInterpolateElement } from '@wordpress/element';
import GutenbergEditor from '../../../es6/gutenberg-editor';
import ClassicEditor from '../../../es6/classic-editor';
import { uniqueId } from 'lodash-es';
import Notice from '../../../components/notices/notice';
import ConfigValues from '../../../es6/config-values';
import RequestUtil from '../../../utils/request-util';
import TextInputField from '../../../components/form-fields/text-input-field';

export default class FocusKeywords extends React.Component {
	static defaultProps = {
		keywords: [],
		loading: false,
		onUpdateKeywords: () => false,
	};

	constructor(props) {
		super(props);

		// Check if Gutenberg is active.
		if (ConfigValues.get_bool('gutenberg_active', 'metabox')) {
			this.editor = new GutenbergEditor();
		} else {
			this.editor = new ClassicEditor();
		}

		this.state = {
			newKeyword: '',
			loading: this.props.loading,
			errorMessage: '',
		};
	}

	componentWillUnmount() {
		// Clean up editor instance
		if (this.editor && typeof this.editor.destroy === 'function') {
			this.editor.destroy();
		}
	}

	componentDidUpdate(prevProps) {
		const { loading } = this.props;

		if (prevProps.loading !== loading) {
			this.setState({ loading });
		}
	}

	handleNewKeyword(newKeyword) {
		this.setState({ newKeyword, errorMessage: '' });
	}

	validateKeyword(keyword) {
		const trimmed = keyword.trim();

		if (!trimmed) {
			return __(
				'Please enter a keyphrase before clicking Add.',
				'wds'
			);
		}

		const keyphrases = trimmed.split(',').map((kw) => kw.trim());
		const hasEmpty = keyphrases.some((kw) => !kw);
		if (hasEmpty) {
			return __(
				'One or more keyphrases are empty. Please remove extra commas.',
				'wds'
			);
		}

		// Require at least one letter or digit (supports non-Latin scripts).
		const hasInvalid = keyphrases.some((kw) => !/[\p{L}\p{N}]/u.test(kw));
		if (hasInvalid) {
			return __(
				'Keyphrases must contain at least one alphanumeric character.',
				'wds'
			);
		}

		return '';
	}

	addKeyword() {
		const { onUpdateKeywords } = this.props;
		const { newKeyword } = this.state;

		const error = this.validateKeyword(newKeyword);
		if (error) {
			this.setState({ errorMessage: error });
			return;
		}

		this.setState({ loading: true, errorMessage: '' });

		RequestUtil.post(
			'wds_analysis_add_keyword',
			ConfigValues.get('nonce', 'metabox'),
			{
				post_id: this.editor.get_data().get_id(),
				keyword: newKeyword.trim(),
			}
		)
			.then((resp) => {
				onUpdateKeywords(resp.split(','));
				this.setState({ newKeyword: '' });
			})
			.catch(() => {
				this.setState({
					loading: false,
					errorMessage: __(
						'Failed to add keyphrase. Please try again.',
						'wds'
					),
				});
			});
	}

	removeKeyword(keyword) {
		const { onUpdateKeywords } = this.props;

		this.setState({ loading: true, errorMessage: '' });

		RequestUtil.post(
			'wds_analysis_remove_keyword',
			ConfigValues.get('nonce', 'metabox'),
			{
				post_id: this.editor.get_data().get_id(),
				keyword,
			}
		)
			.then((resp) => {
				onUpdateKeywords(resp.split(',').filter((kw) => kw));
				this.setState({ newKeyword: '' });
			})
			.catch(() => {
				this.setState({
					loading: false,
					errorMessage: __(
						'Failed to remove keyphrase. Please try again.',
						'wds'
					),
				});
			});
	}

	render() {
		const { keywords } = this.props;
		const { newKeyword, loading, errorMessage } = this.state;

		const focusInputId = uniqueId('wds-focus-input-');

		return (
			<div className="wds-focus-keyword sui-border-frame sui-form-field">
				<label className="sui-label wds-label" htmlFor={focusInputId}>
					{__('Focus keyphrase', 'wds')}
				</label>
				<p className="sui-description wds-description">
					{createInterpolateElement(
						__(
							'You can analyze the post content for up to 3 focus keyphrases. ' +
								'The SEO recommendations for each keyphrase will be displayed in ' +
								'separate tabs below. Enter each keyphrase you want to analyze and ' +
								'click the <strong>Add keyphrase</strong> button, or enter multiple ' +
								'keyphrases separated by commas and click the <strong>Add keyphrase</strong> ' +
								'button only once.',
							'wds'
						),
						{ strong: <strong /> }
					)}
				</p>
				<TextInputField
					id={focusInputId}
					name="wds_focus_input"
					className="wds-keyphrase-input"
					controlGroupClassName="wds-keyphrase-row"
					placeholder={__(
						'E.g. broken iphone screen',
						'wds'
					)}
					value={newKeyword}
					onChange={(value) => this.handleNewKeyword(value)}
					loading={loading}
					isValid={!errorMessage}
					errorMessage={errorMessage}
					suffix={
						<Button
							id="wds_add_keyword"
							className="wds-keyphrase-button sui-button"
							disabled={keywords.length > 2}
							loading={loading}
							text={__('Add', 'wds')}
							onClick={() => this.addKeyword()}
						></Button>
					}
				></TextInputField>
				<TextInput
					type="hidden"
					id="wds_focus"
					name="wds_focus"
					readOnly="readonly"
					value={keywords.join(',')}
				/>

				{keywords.length > 0 && (
					<div
						className="wds-added-keywords-tags"
						id="wds-added-keywords-tags"
					>
						<label className="sui-label">
							{__('Added Keyphrases', 'wds')}
						</label>
						<div className="sui-pagination-active-filters">
							{keywords.map((keyword) => (
								<span
									className="sui-active-filter"
									key={keyword}
								>
									{keyword}
									<button
										type="button"
										className="sui-active-filter-remove wds-remove-keyword"
										aria-label={sprintf(
											/* translators: %s: focus keyphrase */
											__('Remove %s', 'wds'),
											keyword
										)}
										onClick={() =>
											this.removeKeyword(keyword)
										}
									/>
								</span>
							))}
						</div>
					</div>
				)}

				{!keywords.length && (
					<Notice
						type="inactive"
						className="wds-notice"
						icon="sui-icon-info"
						message={__(
							'You need to add focus keyphrases to see recommendations for this article.',
							'wds'
						)}
					></Notice>
				)}
			</div>
		);
	}
}
