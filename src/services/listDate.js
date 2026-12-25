/**
 * The date of a shared list ("2026/12/19") where the person is.
 * The API gives it in universal time without saying so ("2026-12-20T00:13:20"): shown as it
 * comes, a list for the evening of the 19th in Toronto would say the 20th.
 */
export function listDateLabel(listDate) {
  if (!listDate) return "";
  const hasZone = /(Z|[+-]\d{2}:\d{2})$/.test(listDate);
  const date = new Date(hasZone ? listDate : `${listDate}Z`);
  if (Number.isNaN(date.getTime())) return "";
  const twoDigits = (number) => String(number).padStart(2, "0");
  return [date.getFullYear(), twoDigits(date.getMonth() + 1), twoDigits(date.getDate())].join("/");
}
