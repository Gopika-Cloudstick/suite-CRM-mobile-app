import { configureStore } from "@reduxjs/toolkit";

import bookings from "@/modules/bookings/store/bookingSlice";
import branches from "@/modules/branches/store/branchSlice";
import customers from "@/modules/customers/store/customerSlice";
import enquiries from "@/modules/enquiries/store/enquirySlice";
import expenses from "@/modules/expenses/store/expenseSlice";
import inventory from "@/modules/inventory/store/inventorySlice";
import discounts from "@/modules/invoices/store/discountSlice";
import reminders from "@/modules/reminders/store/reminderSlice";
import sales from "@/modules/sales/store/saleSlice";
import settings from "@/modules/settings/store/settingsSlice";
import staff from "@/modules/staff/store/staffSlice";
import transfers from "@/modules/transfers/store/transferSlice";

export const store = configureStore({
	reducer: { settings, branches, staff, customers, inventory, bookings, enquiries, reminders, transfers, discounts, sales, expenses }
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
