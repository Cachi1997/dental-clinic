// Works on the text: new Date('2026-03-01') is midnight UTC, which in
// Argentina is still the day before.
export const formatDate = (date: string) => date.split('-').reverse().join('/')
