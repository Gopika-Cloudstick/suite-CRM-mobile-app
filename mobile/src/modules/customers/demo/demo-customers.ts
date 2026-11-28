import type { Customer } from "../types/customer.types";

export const demoCustomers: Customer[] = [
	{ id: "c1", code: "UC-C0001", name: "Aarav Mehta", branch: "b1", phone: "9845011223", email: "aarav.m@mail.com", city: "Bengaluru", address: "14, MG Road", idType: "Aadhaar Card", idNo: "123412341234", type: "rental", since: "2026-03-14", notes: [["Prefers slim fit. Always picks up on weekends.", "2026-09-02"]] },
	{ id: "c2", code: "UC-C0002", name: "Diya Nair", branch: "b1", phone: "9900144556", email: "diya.nair@mail.com", city: "Bengaluru", address: "88, HSR Layout", idType: "PAN Card", idNo: "ABCDE1234F", type: "rental", since: "2026-05-21", notes: [] },
	{ id: "c3", code: "UC-C0003", name: "Rohan Kapoor", branch: "b1", phone: "9886077889", email: "rohan.k@mail.com", city: "Mysuru", address: "5, Sayyaji Rao Road", idType: "Voter ID", idNo: "ABC1234567", type: "rental", since: "2026-01-08", notes: [["Late return twice before, remind a day early.", "2026-08-11"]] },
	{ id: "c4", code: "UC-C0004", name: "Meera Iyer", branch: "b1", phone: "9742033210", email: "meera.iyer@mail.com", city: "Bengaluru", address: "22, Jayanagar 4th Block", idType: "Aadhaar Card", idNo: "432143214321", type: "rental", since: "2026-06-30", notes: [] },
	{ id: "c5", code: "UC-C0005", name: "Vikram Shah", branch: "b1", phone: "9036055120", email: "vikram.s@mail.com", city: "Bengaluru", address: "7, Koramangala", idType: "Passport", idNo: "K1234567", type: "rental", since: "2026-02-19", notes: [] },
	{ id: "c6", code: "UC-C0006", name: "Sana Khan", branch: "b1", phone: "9880066341", email: "sana.khan@mail.com", city: "Bengaluru", address: "31, Frazer Town", idType: "Aadhaar Card", idNo: "567856785678", type: "rental", since: "2026-07-04", notes: [] },
	{ id: "c7", code: "UC-C0007", name: "Walk-in Arjun", branch: "b1", phone: "9811122233", email: "", city: "", address: "", idType: "", idNo: "", type: "sale", since: "2026-10-12", notes: [] },
	{ id: "c8", branch: "b2", code: "UC-C0008", name: "Ishaan Rao", phone: "9845122334", email: "ishaan.r@mail.com", city: "Bengaluru", address: "9, 5th Block, Koramangala", idType: "Aadhaar Card", idNo: "345634563456", type: "rental", since: "2026-09-02", notes: [] },
	{ id: "c9", branch: "b3", code: "UC-C0009", name: "Kavya Reddy", phone: "9845233445", email: "kavya.r@mail.com", city: "Bengaluru", address: "12, 4th Block, Jayanagar", idType: "PAN Card", idNo: "FGHIJ5678K", type: "rental", since: "2026-10-05", notes: [] }
];
