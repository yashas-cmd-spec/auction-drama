export function formatCurrency(lakhs: number | null | undefined): string {
  if (lakhs === null || lakhs === undefined) return 'Not Disclosed';
  if (lakhs === 0) return '₹ 0.00 CRORE';
  if (lakhs >= 100) {
    const cr = lakhs / 100;
    return `₹ ${cr.toFixed(2)} CRORE`;
  }
  return `₹ ${lakhs} LAKH`;
}

export function formatCurrencyCompact(lakhs: number | null | undefined): string {
  if (lakhs === null || lakhs === undefined) return '—';
  if (lakhs >= 100) {
    return `₹${(lakhs / 100).toFixed(2)} Cr`;
  }
  return `₹${lakhs} L`;
}

export function formatRole(role: string): string {
  switch (role) {
    case 'BATTER':
      return 'Batter';
    case 'BOWLER':
      return 'Bowler';
    case 'ALL_ROUNDER':
      return 'All-Rounder';
    case 'WICKETKEEPER':
      return 'Wicketkeeper';
    default:
      return role;
  }
}

export function formatCategory(cat: string): string {
  switch (cat) {
    case 'CAPPED_INDIAN':
      return 'Capped Indian';
    case 'UNCAPPED_INDIAN':
      return 'Uncapped Indian';
    case 'OVERSEAS':
      return 'Overseas';
    default:
      return cat;
  }
}

export function formatStatusBadge(status: string): string {
  switch (status) {
    case 'WAITING':
      return 'Waiting';
    case 'STARTING_SOON':
      return 'Starting Soon';
    case 'LIVE_AUCTION':
      return 'Live Auction';
    case 'PAUSED':
      return 'Paused';
    case 'COMPLETED':
      return 'Completed';
    case 'CLOSED':
      return 'Closed';
    default:
      return status;
  }
}
