import type { ComponentType } from "react";

import { Screen } from "@/common/components/layout/Screen";
import { Empty } from "@/common/components/ui/Empty";
import { useCan } from "@/common/hooks/useLookups";

/**
 * Route guard: the page only mounts when the signed-in person's role may view `module` (the same Roles & Permissions
 * switch the website's route guard reads). A deep link, a notification or a stale back-stack entry to a page the role
 * was not granted lands on a plain "no access" screen instead of the page.
 */
export function requireAccess<P extends object>(module: string, title: string, Page: ComponentType<P>): ComponentType<P> {
	function Guarded(props: P) {
		const can = useCan();
		if (!can(module)) {
			return (
				<Screen title={title}>
					<Empty title="No access" text="Your role does not include this page. Ask an administrator if you need it." />
				</Screen>
			);
		}
		return <Page {...props} />;
	}
	Guarded.displayName = `RequireAccess(${module})`;
	return Guarded;
}
