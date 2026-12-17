// WordPress `date` is the site's local wall-clock time without an offset; format it
// as-is (treated as UTC) so the shown date never shifts with the server's timezone.
const fmt = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

export const formatWPDate = (date: string) => fmt.format(new Date(`${date}Z`));
