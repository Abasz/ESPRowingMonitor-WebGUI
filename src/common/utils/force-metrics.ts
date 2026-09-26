export interface IPeakForce {
    peakForce: number;
    peakForcePositionNorm: number;
}

export function computePeakForce(forces: ReadonlyArray<number>): IPeakForce {
    const { peakForce, peakForceIndex }: { peakForce: number; peakForceIndex: number } = forces.reduce(
        (
            accumulator: { peakForce: number; peakForceIndex: number },
            force: number,
            index: number,
        ): { peakForce: number; peakForceIndex: number } =>
            force > accumulator.peakForce ? { peakForce: force, peakForceIndex: index } : accumulator,
        { peakForce: 0, peakForceIndex: 0 },
    );

    return {
        peakForce,
        peakForcePositionNorm: forces.length > 1 ? (peakForceIndex / (forces.length - 1)) * 100 : 0,
    };
}

export function computeMeanForce(forces: ReadonlyArray<number>): number {
    if (forces.length === 0) {
        return 0;
    }

    return forces.reduce((sum: number, force: number): number => sum + force, 0) / forces.length;
}

export interface IStrokeForceCurve {
    avgForce: number;
    handleForces: ReadonlyArray<number>;
}

export function computeAverageStrokeForce(strokes: ReadonlyArray<IStrokeForceCurve>): number | undefined {
    const strokeAverageForces: Array<number> = strokes
        .filter((stroke: IStrokeForceCurve): boolean => stroke.handleForces.length > 0)
        .map((stroke: IStrokeForceCurve): number => stroke.avgForce);

    if (strokeAverageForces.length === 0) {
        return undefined;
    }

    return computeMeanForce(strokeAverageForces);
}
