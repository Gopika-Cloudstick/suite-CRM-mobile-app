export interface Expense {
	id: string;
	voucher: string;
	date: string;
	cat: string;
	amount: number;
	mode: string;
	/** The bank used, for any payment that is not cash. */
	bank?: string;
	branch: string;
	notes: string;
}
