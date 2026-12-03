import type { IDashboardLayoutConfig } from "../../common/common.interfaces";

export const LANDSCAPE_GRID_COLUMNS = 4;
export const LANDSCAPE_GRID_ROWS = 3;
export const PORTRAIT_GRID_COLUMNS = 3;
export const PORTRAIT_GRID_ROWS = 4;

/**
 * Default landscape layout (4 columns × 3 rows).
 * Tiles listed here will appear in the default landscape dashboard layout.
 */
export const DEFAULT_LANDSCAPE_LAYOUT: IDashboardLayoutConfig = {
    tiles: [
        { id: "distance", position: { rowStart: 1, columnStart: 1, rowSpan: 1, columnSpan: 1 } },
        { id: "pace", position: { rowStart: 1, columnStart: 2, rowSpan: 1, columnSpan: 1 } },
        { id: "power", position: { rowStart: 1, columnStart: 3, rowSpan: 1, columnSpan: 1 } },
        { id: "strokeRate", position: { rowStart: 1, columnStart: 4, rowSpan: 1, columnSpan: 1 } },
        { id: "timer", position: { rowStart: 2, columnStart: 1, rowSpan: 1, columnSpan: 1 } },
        { id: "forceCurve", position: { rowStart: 2, columnStart: 2, rowSpan: 2, columnSpan: 1 } },
        { id: "distPerStroke", position: { rowStart: 2, columnStart: 3, rowSpan: 1, columnSpan: 1 } },
        { id: "totalStrokes", position: { rowStart: 2, columnStart: 4, rowSpan: 1, columnSpan: 1 } },
        { id: "dragFactor", position: { rowStart: 3, columnStart: 1, rowSpan: 1, columnSpan: 1 } },
        { id: "driveTime", position: { rowStart: 3, columnStart: 3, rowSpan: 1, columnSpan: 1 } },
        { id: "recoveryTime", position: { rowStart: 3, columnStart: 4, rowSpan: 1, columnSpan: 1 } },
    ],
};

/**
 * Default portrait layout (3 columns × 4 rows).
 * Tiles listed here will appear in the default portrait dashboard layout.
 */
export const DEFAULT_PORTRAIT_LAYOUT: IDashboardLayoutConfig = {
    tiles: [
        { id: "distance", position: { rowStart: 1, columnStart: 1, rowSpan: 1, columnSpan: 1 } },
        { id: "pace", position: { rowStart: 1, columnStart: 2, rowSpan: 1, columnSpan: 1 } },
        { id: "strokeRate", position: { rowStart: 1, columnStart: 3, rowSpan: 1, columnSpan: 1 } },
        { id: "power", position: { rowStart: 2, columnStart: 1, rowSpan: 1, columnSpan: 1 } },
        { id: "timer", position: { rowStart: 2, columnStart: 2, rowSpan: 1, columnSpan: 1 } },
        { id: "distPerStroke", position: { rowStart: 2, columnStart: 3, rowSpan: 1, columnSpan: 1 } },
        { id: "forceCurve", position: { rowStart: 4, columnStart: 1, rowSpan: 1, columnSpan: 2 } },
        { id: "totalStrokes", position: { rowStart: 4, columnStart: 3, rowSpan: 1, columnSpan: 1 } },
        { id: "dragFactor", position: { rowStart: 3, columnStart: 1, rowSpan: 1, columnSpan: 1 } },
        { id: "driveTime", position: { rowStart: 3, columnStart: 2, rowSpan: 1, columnSpan: 1 } },
        { id: "recoveryTime", position: { rowStart: 3, columnStart: 3, rowSpan: 1, columnSpan: 1 } },
    ],
};
