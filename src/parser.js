// Only documented/verified formats belong here. Never search arbitrary text for
// plausible dates: the sequential part of a serial number can look like a date.
export function parseBatteryCode(raw, now = new Date()) {
  const unknown = {
    raw,
    date: null,
    dateLabel: 'Date not recognised',
    note: 'Expected SRAM’s 10-digit battery serial (VVWWYZZZZZ). The complete contents are preserved below; no date has been guessed.',
    fields: [],
  };
  const serial = raw.trim();
  if (!/^\d{10}$/.test(serial)) return unknown;
  const vendor = serial.slice(0, 2);
  const week = Number(serial.slice(2, 4));
  const yearDigit = Number(serial[4]);
  const sequence = serial.slice(5);
  if (week < 1 || week > 53) return {
    ...unknown,
    note: `The week field is ${serial.slice(2, 4)}, outside 01–53. Check the serial; no date has been assigned.`,
  };
  const years = [];
  for (let year = 2015; year <= now.getUTCFullYear(); year++) {
    if (year % 10 === yearDigit) years.push(year);
  }
  const fields = [
    ['Serial number', serial],
    ['Vendor code', `${vendor} (manufacturer not identified)`],
    ['Production week', String(week)],
    ['Year digit', String(yearDigit)],
    ['Sequence number', sequence],
    ['Format', `${vendor} · ${serial.slice(2, 4)} · ${yearDigit} · ${sequence}`],
  ];
  const basis = 'SRAM encodes only the final year digit. Possible years assume a commercial eTap/AXS battery made from 2015 through the current year. No exact day or week-calendar convention is specified.';
  return {
    raw, serial, vendor, week, yearDigit, sequence, years, fields,
    date: years.length === 1 ? { year: years[0], week, inferred: true } : null,
    dateLabel: years.length === 1
      ? `Week ${week} · likely ${years[0]}`
      : years.length ? `Week ${week} · ${years.join(' or ')}` : `Week ${week} · year ends in ${yearDigit}`,
    note: years.length === 1 ? `Decade inferred, not encoded. ${basis}`
      : years.length ? `Decade is ambiguous. Your purchase history may distinguish these years. ${basis}`
        : `No matching year in the assumed production range. Check the number and your device’s clock. ${basis}`,
  };
}
