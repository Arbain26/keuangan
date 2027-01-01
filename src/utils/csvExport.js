/**
 * Exports financial transactions to a UTF-8 CSV file (Excel-compatible with BOM).
 */
export function buildTransactionsCsvContent({
  transactions = [],
  currency = 'IDR',
  exchangeRate = 16200,
}) {
  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = ['Tanggal', 'Tipe', 'Kategori', 'Nominal', 'Mata Uang', 'Keterangan'];
  const rows = transactions.map((tx) => {
    const rawAmt = Number(tx.amount) || 0;
    const displayAmt =
      currency === 'USD' ? Number((rawAmt / exchangeRate).toFixed(2)) : rawAmt;
    return [
      tx.date || '',
      tx.type === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran',
      tx.category || 'lainnya',
      displayAmt,
      currency,
      tx.description || '',
    ]
      .map(escapeCell)
      .join(',');
  });

  return '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
}

export function exportTransactionsToCsv({
  transactions = [],
  currency = 'IDR',
  exchangeRate = 16200,
}) {
  const csvContent = buildTransactionsCsvContent({
    transactions,
    currency,
    exchangeRate,
  });
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Keuangan_Report_${currency}_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  return true;
}
