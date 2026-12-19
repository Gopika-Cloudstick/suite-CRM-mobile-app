import type { Scope } from "@/common/utils/scope";
import type { AccessoryItem, Garment } from "../types/inventory.types";

/** The branch a garment belongs to. Its accessories belong to that branch too: a garment on loan keeps its own branch's accessories. */
export const homeBranchOf = (g: Pick<Garment, "branch" | "home">): string => g.home ?? g.branch;

/** The accessories of one branch (every branch keeps its own list). With no branch known there is nothing to offer, so nothing is mixed in. */
export const accessoriesOfBranch = (list: AccessoryItem[], branch: string | undefined): AccessoryItem[] => (branch ? list.filter((a) => !a.branch || a.branch === branch) : []);

/** Whether the person may change a garment's accessories: a branch user only for garments that belong to their own branch. */
export const canChangeGarmentAccessories = (scope: Scope, g: Pick<Garment, "branch" | "home">): boolean => !scope.isBound || scope.branchId === homeBranchOf(g);
