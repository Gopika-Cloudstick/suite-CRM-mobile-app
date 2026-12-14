import { requireAccess } from "@/common/components/layout/RequireAccess";
import Page from "@/modules/dashboard/pages/RentalsStaffPage";

// The website shows its Dashboard "Rentals and staff" tab to roles that may view Reports.
export default requireAccess("Report", "Rentals and Staff", Page);
