import { requireAccess } from "@/common/components/layout/RequireAccess";
import Page from "@/modules/activityLog/pages/ActivityLogPage";

export default requireAccess("Setting", "Activity Log", Page);
