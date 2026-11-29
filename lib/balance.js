// The one place where ledger arithmetic lives.
// Positive balance = customer owes the shopkeeper.
// udhaar adds, payment subtracts, a reversal is the exact opposite of the row it reverses.

function effectOf(row, byId) {
  switch (row.kind) {
    case 'udhaar':
      return row.amount;
    case 'payment':
      return -row.amount;
    case 'reversal': {
      const target = byId.get(row.reverses_id);
      return target ? -effectOf(target, byId) : 0;
    }
    default:
      return 0;
  }
}

// rows: ledger rows of any customers; reversals must be in the same list as the rows they reverse.
export function computeBalance(rows) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return rows.reduce((sum, r) => sum + effectOf(r, byId), 0);
}

// -> [{ id, name, balance }] sorted by balance descending, then name.
export function balancesByCustomer(customers, rows) {
  const grouped = new Map();
  for (const r of rows) {
    if (!grouped.has(r.customer_id)) grouped.set(r.customer_id, []);
    grouped.get(r.customer_id).push(r);
  }
  return customers
    .map((c) => ({ id: c.id, name: c.name, balance: computeBalance(grouped.get(c.id) || []) }))
    .sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name));
}
