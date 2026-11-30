/**
 * Las fechas del backend llegan como hora de Madrid sin zona (`2026-06-10T18:00:00`).
 * El servidor de SSR corre en UTC, así que hay que leerlas con el desfase de Madrid
 * (que cambia en verano) para no moverlas de hora.
 */

export const MADRID_TIME_ZONE = "Europe/Madrid";

/** Añade el desfase de Madrid a una fecha local sin zona; si ya trae zona, la deja igual. */
export function withMadridOffset(localDateTime: string): string {
    if (/(Z|[+-]\d{2}:?\d{2})$/.test(localDateTime)) return localDateTime;
    const asUtc = new Date(`${localDateTime}Z`);
    if (Number.isNaN(asUtc.getTime())) return localDateTime;
    const zone = new Intl.DateTimeFormat("en-US", { timeZone: MADRID_TIME_ZONE, timeZoneName: "longOffset" })
        .formatToParts(asUtc)
        .find((part) => part.type === "timeZoneName")?.value;
    const offset = zone?.replace("GMT", "") || "+00:00";
    return `${localDateTime}${offset}`;
}

/** El instante que representa una fecha local de Madrid. */
export function madridInstant(value: string): Date {
    const date = new Date(withMadridOffset(value));
    // Años absurdos (p. ej. «0202») tienen un desfase histórico que no se puede leer
    return Number.isNaN(date.getTime()) ? new Date(value) : date;
}

/** Día (`AAAA-MM-DD`) de un instante en el calendario de Madrid. */
export function madridDay(instant: Date): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: MADRID_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(instant);
}

/** Último segundo del día de Madrid en el que cae `instant`. */
export function endOfMadridDay(instant: Date): Date {
    return madridInstant(`${madridDay(instant)}T23:59:59`);
}
