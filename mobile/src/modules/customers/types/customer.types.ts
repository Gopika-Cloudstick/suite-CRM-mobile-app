export interface Customer {
	id: string;
	code: string;
	name: string;
	phone: string;
	email: string;
	city: string;
	address: string;
	/** The ID proof type; for "Other" it is the name the staff typed (a driving licence, for example). */
	idType: string;
	idNo: string;
	/** The file name of the ID proof document that was attached. */
	idDoc?: string;
	type: "rental" | "sale";
	/** The branch the customer was registered at. */
	branch: string;
	since: string;
	/** Who registered the customer. */
	createdBy?: string;
	notes: [text: string, date: string, by?: string][];
}

export type CustomerInput = Pick<Customer, "name" | "phone" | "email" | "city" | "address" | "idType" | "idNo">;
