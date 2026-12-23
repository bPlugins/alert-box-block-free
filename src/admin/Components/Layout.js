import { __ } from '@wordpress/i18n';

import { routeHref } from '../utils/hashRoute';

// The free plugin's header: "Our Plugins" and "Upgrade Pro" open the local tabs.
import Header from './FreeHeader';

// A function, so the labels are translated when the page renders (after translations load).
const getNavigation = () => [
	{ name: __('Welcome', 'alert-box-block'), route: 'welcome' },
	{ name: __('Blocks', 'alert-box-block'), route: 'blocks' },
	{ name: __('Pro Features', 'alert-box-block'), route: 'pro-features' },
	{ name: __('Pricing', 'alert-box-block'), route: 'pricing' },
	{ name: __('Feature Comparison', 'alert-box-block'), route: 'feature-comparison' },
	{ name: __('Settings', 'alert-box-block'), route: 'settings' },
];

const Layout = ({ route, children, ...props }) => {
	return <div className='bPlDashboard'>
		<Header {...props}>
			<nav className='bPlDashboardNav'>
				{getNavigation().map((item) => <a
					key={item.route}
					href={routeHref(item.route)}
					className={`navLink ${route === item.route ? 'active' : ''}`}
					aria-current={route === item.route ? 'page' : undefined}
				>
					{item.name}
				</a>)}
			</nav>
		</Header>

		<main className='bPlDashboardMain'>
			{children}
		</main>
	</div>
}
export default Layout;
