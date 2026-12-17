// When the feeds are downloaded again: at fixed times of the reader's day, noon and midnight
// (their clock, not UTC). A cache is good until the next one, so a visit at 11:00 with feeds
// from before midnight downloads them again, and one with feeds from 08:00 uses them until noon.
export const REFRESH_HOURS = [0, 12];

/** The first refresh time strictly after `now`. */
export function nextRefreshAt(now = new Date()) {
    const next = REFRESH_HOURS
        .map(hour => new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour))
        .find(time => time > now);
    // Past the last one today: the first one tomorrow (Date rolls over months and years)
    return next || new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, REFRESH_HOURS[0]);
}

/** How long a cache filled at `now` lasts, in minutes (what KeyValueStore.set takes). */
export function minutesUntilNextRefresh(now = new Date()) {
    return Math.ceil((nextRefreshAt(now) - now) / 60000);
}
