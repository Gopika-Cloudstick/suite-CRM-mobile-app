import { Screen } from "@/common/components/layout/Screen";
import { DiscountList } from "../components/DiscountList";

export default function DiscountsPage() {
	return (
		<Screen title="Discount Approvals">
			<DiscountList />
		</Screen>
	);
}
