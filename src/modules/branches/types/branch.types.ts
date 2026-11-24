export interface Branch {
	id: string;
	name: string;
	code: string;
	city: string;
	phone: string;
	email: string;
	gst: string;
	deposit: boolean;
	depositPct: number;
	manager: string;
	address: string;
	prefix: string;
}

export interface FinancialYear {
	id: string;
	label: string;
	start: string;
	end: string;
	locked: boolean;
}
