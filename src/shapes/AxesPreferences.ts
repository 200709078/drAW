/**
 * Koordinat eksenlerinin cihaz tercihi (kullanıcı kararı 2026-12-25): bölge, sayılar ve ızgara için en son ne seçildiyse
 * yeni eksenler öyle gelir. Çizime değil, bu cihaza kaydedilir (localStorage). İlk kullanımda dört bölge, sayılar kapalı,
 * ızgara kapalı.
 */

export type AxesPreferences = {
    firstQuadrant: boolean;
    numbers: boolean;
    grid: boolean;
};

const STORAGE_KEY = "draw:axes-options";

export const DEFAULT_AXES_PREFERENCES: AxesPreferences = {
    firstQuadrant: false,
    numbers: false,
    grid: false
};

export function readAxesPreferences(): AxesPreferences {

    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);

        if (raw === null) {
            return { ...DEFAULT_AXES_PREFERENCES };
        }

        const parsed: unknown = JSON.parse(raw);

        if (typeof parsed !== "object" || parsed === null) {
            return { ...DEFAULT_AXES_PREFERENCES };
        }

        const record = parsed as Record<string, unknown>;
        const read = (key: keyof AxesPreferences): boolean =>
            typeof record[key] === "boolean" ? record[key] as boolean : DEFAULT_AXES_PREFERENCES[key];

        return { firstQuadrant: read("firstQuadrant"), numbers: read("numbers"), grid: read("grid") };
    } catch {
        return { ...DEFAULT_AXES_PREFERENCES };
    }

}

export function writeAxesPreferences(preferences: AxesPreferences): void {

    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
        // Saklanamazsa yalnız bu oturumdaki eksenler etkilenir.
    }

}

/** Tek bir seçeneği değiştirip saklar. */
export function updateAxesPreference(key: keyof AxesPreferences, value: boolean): void {

    writeAxesPreferences({ ...readAxesPreferences(), [key]: value });

}
