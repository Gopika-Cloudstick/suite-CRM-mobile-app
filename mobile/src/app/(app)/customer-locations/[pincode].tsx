import { requireAccess } from "@/common/components/layout/RequireAccess";
import Page from "@/modules/customerLocations/pages/PincodeCustomersPage";

export default requireAccess("Customer Location", "Customer Locations", Page);
