import { Screen } from "@/common/components/layout/Screen";
import { Empty } from "@/common/components/ui/Empty";

import MyPerformanceSection, { useShowsMyPerformance } from "../components/MyPerformanceSection";

// The website's "My Performance" page: the signed-in person's own sales, bookings, billing, discounts and alterations for a
// From / To range, with the payments they still have to collect. The same section the dashboard shows, on a page of its own,
// so it can be opened from the More menu like the website's sidebar. A role with none of the modules it reports on sees "No access".
export default function MyPerformancePage() {
	const show = useShowsMyPerformance();
	return (
		<Screen title="My Performance">
			{show
				? <MyPerformanceSection />
				: <Empty title="No access" text="Your role does not include this page. Ask an administrator if you need it." />}
		</Screen>
	);
}
