import { describe, expect, it } from "vitest";

import { computeAverageStrokeForce, computeMeanForce, computePeakForce } from "./force-metrics";

describe("computePeakForce function", (): void => {
    it("should return the peak force and its normalised position", (): void => {
        expect(computePeakForce([10, 50, 100])).toEqual({ peakForce: 100, peakForcePositionNorm: 100 });
    });

    it("should normalise a mid-curve peak against the curve length", (): void => {
        expect(computePeakForce([10, 80, 60, 20, 5])).toEqual({ peakForce: 80, peakForcePositionNorm: 25 });
    });

    it("should use the first occurrence when multiple samples are tied for peak", (): void => {
        expect(computePeakForce([50, 50, 50])).toEqual({ peakForce: 50, peakForcePositionNorm: 0 });
    });

    it("should return a position of 0 for a single-sample curve", (): void => {
        expect(computePeakForce([42])).toEqual({ peakForce: 42, peakForcePositionNorm: 0 });
    });

    it("should return zeros for an empty curve", (): void => {
        expect(computePeakForce([])).toEqual({ peakForce: 0, peakForcePositionNorm: 0 });
    });

    it("should floor the peak at 0 when every sample is negative", (): void => {
        expect(computePeakForce([-10, -5])).toEqual({ peakForce: 0, peakForcePositionNorm: 0 });
    });
});

describe("computeMeanForce function", (): void => {
    it("should compute mean of a single-element array", (): void => {
        expect(computeMeanForce([100])).toBe(100);
    });

    it("should compute mean of multiple forces", (): void => {
        expect(computeMeanForce([100, 200, 300])).toBe(200);
    });

    it("should return 0 for an empty array", (): void => {
        expect(computeMeanForce([])).toBe(0);
    });

    it("should handle non-integer forces", (): void => {
        expect(computeMeanForce([10.5, 20.5])).toBe(15.5);
    });
});

describe("computeAverageStrokeForce function", (): void => {
    it("should average the per-stroke force means", (): void => {
        expect(
            computeAverageStrokeForce([
                { avgForce: 200, handleForces: [100, 300] },
                { avgForce: 300, handleForces: [200, 400] },
            ]),
        ).toBe(250);
    });

    it("should skip strokes without a force curve", (): void => {
        expect(
            computeAverageStrokeForce([
                { avgForce: 200, handleForces: [100, 300] },
                { avgForce: 0, handleForces: [] },
            ]),
        ).toBe(200);
    });

    it("should return undefined when no stroke has a force curve", (): void => {
        expect(computeAverageStrokeForce([{ avgForce: 0, handleForces: [] }])).toBeUndefined();
    });

    it("should return undefined for an empty stroke list", (): void => {
        expect(computeAverageStrokeForce([])).toBeUndefined();
    });
});
