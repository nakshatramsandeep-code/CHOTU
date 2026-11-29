// Whole-rupee amount with Indian digit grouping; negatives read "-₹200" (customer paid in advance).
export const rupees = (n) => `${n < 0 ? '-' : ''}₹${Math.abs(Number(n)).toLocaleString('en-IN')}`;
