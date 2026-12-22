// Shop-local calendar dates for reports.
//
// The app serves Pakistani shop owners (rupees, JazzCash/Easypaisa) and
// stores no per-tenant timezone yet, so reports default to Asia/Karachi.
// Pass an explicit IANA zone to override; unknown zones fall back to the
// default instead of throwing. A per-tenant BusinessSettings.timezone
// column is the natural follow-up — it needs a schema change plus
// `npx prisma db push`, which is already pending for other columns —
// but nothing in this module depends on it.

export const DEFAULT_SHOP_TIMEZONE = "Asia/Karachi";

export function resolveTimeZone(value) {
  if (typeof value !== "string" || value.trim() === "") {
    return DEFAULT_SHOP_TIMEZONE;
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return value;
  } catch {
    return DEFAULT_SHOP_TIMEZONE;
  }
}

// "YYYY-MM-DD" for `date` in `timeZone` ("en-CA" formats as YYYY-MM-DD).
export function localDateKey(date, timeZone) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

// Offset of `timeZone` from UTC at `date`, in milliseconds.
function zoneOffsetMs(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);

  const get = (type) => parts.find((part) => part.type === type)?.value;

  const asUtc = Date.UTC(
    Number(get("year")),
    Number(get("month")) - 1,
    Number(get("day")),
    Number(get("hour")) % 24,
    Number(get("minute")),
    Number(get("second")),
  );

  return asUtc - date.getTime();
}

// UTC instant of local midnight starting the given local calendar date.
// The offset is refined once: across a DST change the offset at UTC
// midnight can differ from the offset at local midnight.
export function localMidnightUtc(year, month, day, timeZone) {
  const utcMidnight = Date.UTC(year, month - 1, day);

  const firstGuess =
    utcMidnight - zoneOffsetMs(new Date(utcMidnight), timeZone);

  return new Date(utcMidnight - zoneOffsetMs(new Date(firstGuess), timeZone));
}

// [from, to) covering the last `days` local calendar days ending today,
// plus the local "YYYY-MM-DD" key of each day in the range, oldest first.
// `to` is local midnight at the start of tomorrow, so the range is an
// exclusive-end window: a sale stamped at any hour of today is inside.
export function localDayRange(days, timeZone, now = new Date()) {
  const [year, month, day] = localDateKey(now, timeZone)
    .split("-")
    .map(Number);

  const todaySerial = Date.UTC(year, month - 1, day);
  const DAY_MS = 24 * 60 * 60 * 1000;

  const dates = [];

  for (let i = days - 1; i >= 0; i--) {
    const serial = new Date(todaySerial - i * DAY_MS);
    dates.push(localDateKey(serial, "UTC"));
  }

  const [fromYear, fromMonth, fromDay] = dates[0].split("-").map(Number);
  const from = localMidnightUtc(fromYear, fromMonth, fromDay, timeZone);

  const tomorrowSerial = new Date(todaySerial + DAY_MS);
  const to = localMidnightUtc(
    tomorrowSerial.getUTCFullYear(),
    tomorrowSerial.getUTCMonth() + 1,
    tomorrowSerial.getUTCDate(),
    timeZone,
  );

  return { from, to, dates };
}
