import { createHeightStore } from "@/common/utils/heightStore";

// Height of the pinned Home header (greeting, branch, Overview / Your work); close to the real value so the first frame is right.
const store = createHeightStore(136);
export const setHomeTopHeight = store.set;
export const useHomeTopHeight = store.use;
