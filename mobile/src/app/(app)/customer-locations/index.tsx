import { requireAccess } from "@/common/components/layout/RequireAccess";
import Page from "@/modules/customerLocations/pages/CustomerLocationsPage";

export default requireAccess("Customer Location", "Customer Locations", Page);
