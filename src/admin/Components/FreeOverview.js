import { __ } from '@wordpress/i18n';

import OverviewBase from '../../../../bpl-tools/Admin/Welcome/Overview/Base';
import { arrowRightIcon } from '../../../../bpl-tools/Admin/utils/icons';

/**
 * The Welcome overview for this free plugin: same as bpl-tools Admin/Welcome/Overview/Free, but
 * the "Upgrade to Pro" link has no crown icon (wordpress.org: no lock or crown marks in the
 * free plugin). Imported directly, so the Pro-plan badge styles (Overview/pro.scss) never ship.
 */
const FreeOverview = (props) => <OverviewBase
	{...props}
	planBadge={<span className='planBadge isFree'>{__('Free Plan', 'alert-box-block')}</span>}
	upgradeLink={<a className='ghostBtn' href='#pricing'>
		{__('Upgrade to Pro', 'alert-box-block')}
		{arrowRightIcon}
	</a>}
/>;
export default FreeOverview;
