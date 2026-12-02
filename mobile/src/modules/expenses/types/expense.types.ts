/** A payment voucher raised for an expense. On the website it is a separate step, so an expense may have none. */
export interface Voucher {
	no: string;
	date: string;
	/** Who authorised the payment. */
	by: string;
	/** Reference, transaction or cheque number. */
	details: string;
	/** The file name of the supporting bill or receipt. */
	receipt?: string;
}

export interface Expense {
	id: string;
	/** The expense number, like EXP-0001. */
	code: string;
	date: string;
	cat: string;
	amount: number;
	mode: string;
	/** The bank used, for any payment that is not cash. */
	bank?: string;
	branch: string;
	notes: string;
	/** The website's separate description field; the app keeps it as it is. */
	description?: string;
	voucher: Voucher | null;
}

export interface ExpenseCategory {
	name: string;
	active: boolean;
}
