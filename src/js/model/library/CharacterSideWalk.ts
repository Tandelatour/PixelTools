/**
 * The walk seen from the side, drawn by Tan: 8 frames of 32-cell rows of the normal body
 * facing right, head on row 3 like the still body. SIDE_WALK_BOB says how
 * many rows the whole character goes down (or up) on each frame.
 */
export const SIDE_WALK_BOB: number[] = [0, 1, 0, -1, 0, 1, 0, -1];

// Empty until Tan's cleaned frames arrive: the creator then keeps its
// computed side walk (the body has only its still frame).
export const SIDE_WALK: string[][] = [];
