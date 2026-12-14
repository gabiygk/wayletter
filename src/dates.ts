/** Everything here works on plain "YYYY-MM-DD" text, so nothing shifts when you change time zone. */
const at = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00Z`);
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { ...o, timeZone: 'UTC' }).format(at(d));

export const dateOf = (w: string) => w.slice(0, 10);
export const timeOf = (w: string | null) => (w && w.length > 10 ? w.slice(11) : '');
export const weekday = (d: string) => fmt(d, { weekday: 'short' });
export const longDay = (d: string) => fmt(d, { weekday: 'long' });
export const month = (d: string) => fmt(d, { month: 'long' });
export const dayNum = (d: string) => String(at(d).getUTCDate());
/** "Mar 25" */
export const monthDay = (d: string) => fmt(d, { month: 'short', day: 'numeric' });
/** "Thu, Mar 25" */
export const dated = (d: string) => `${weekday(d)}, ${monthDay(d)}`;
/** "Thu 25" */
export const short = (d: string) => `${weekday(d)} ${dayNum(d)}`;
export const addDays = (d: string, n: number) => { const x = at(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const nights = (a: string, b: string) => Math.round((at(b).getTime() - at(a).getTime()) / 864e5);
export const range = (a: string, b: string) => { const out: string[] = []; for (let d = a; d <= b && out.length < 120; d = addDays(d, 1)) out.push(d); return out; };

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const count = (n: number, one: string, many = one + 's') => `${WORDS[n] ?? n} ${n === 1 ? one : many}`;
