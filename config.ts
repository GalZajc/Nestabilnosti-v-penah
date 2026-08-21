/**
 * Physical and numerical parameters are kept here so that the model can be
 * explored without hunting through rendering code.
 */
export const MODEL = {
    a: 100,
    minimumGasFraction: Math.PI / (2 * Math.sqrt(3)),
    maximumGasFraction: 1,
    initialGasFraction: 0.96,
    initialFilmThicknessRatio: 0,
    maximumFilmThicknessRatio: 0.04,
    gasFractionStep: 0.0001,
    filmThicknessRatioStep: 0.0005,
    bisectionTolerance: 1e-10,
    goldenSectionTolerance: 1e-10,
    maximumIterations: 160,
    geometryTolerance: 1e-8,
} as const;

export const VIEW = {
    standardViewBox: { x: -110, y: -175, width: 400, height: 225 },
    latticeScale: 5.5,
    latticeRadius: 3,
    lineWidth: 1.35,
    guideWidth: 0.65,
    pointRadius: 2.2,
    labelOffset: 8,
} as const;

export const COLORS = {
    background: '#0f172a',
    frame: '#38bdf8',
    frameFill: 'rgba(56, 189, 248, 0.025)',
    film: '#e2e8f0',
    liquid: '#0891b2',
    liquidSecondary: '#64748b',
    construction: '#f59e0b',
    label: '#cbd5e1',
    positive: '#22d3ee',
    negative: '#fb7185',
} as const;
