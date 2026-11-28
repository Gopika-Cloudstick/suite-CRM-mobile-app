import { useState } from "react";

import { Screen } from "@/common/components/layout/Screen";
import { useTabSwipe } from "@/common/hooks/useTabSwipe";
import { Segmented } from "@/common/components/ui/Chips";
import { useDiscountRights } from "@/common/hooks/useLookups";
import { DiscountList } from "../components/DiscountList";
import { DiscountReport } from "../components/DiscountReport";

export default function DiscountsPage() {
	const { canApprove } = useDiscountRights();
	const [tab, setTab] = useState("requests");
	const swipe = useTabSwipe(["requests", "report"], tab, setTab);
	return (
		<Screen swipe={swipe} title={canApprove ? "Discount Approvals" : "Discounts"}>
			<Segmented value={tab} onChange={setTab} options={[["requests", "Requests"], ["report", "Report"]]} />
			{tab === "requests" ? <DiscountList /> : <DiscountReport />}
		</Screen>
	);
}
