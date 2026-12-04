const count = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

export const formatRecordedGames = (total: number) =>
  `${count.format(total)} ${total === 1 ? 'game' : 'games'}`;
