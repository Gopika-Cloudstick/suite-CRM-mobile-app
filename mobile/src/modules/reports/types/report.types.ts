export type Cell = string | number;

export interface ReportDef {
	group: string;
	title: string;
	cols: string[];
	rows: Cell[][];
	totals: Cell[] | null;
}
