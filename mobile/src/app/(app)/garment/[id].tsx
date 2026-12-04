import { requireAccess } from "@/common/components/layout/RequireAccess";
import Page from "@/modules/inventory/pages/GarmentDetailPage";

export default requireAccess("Inventory", "Inventory", Page);
