export interface Point {
    x: number;
    y: number;
}

export interface Segment {
    start: Point;
    end: Point;
}

export interface CircularArc {
    start: Point;
    end: Point;
    center: Point;
    radius: number;
    /** Signed central angle in radians. Negative means clockwise. */
    sweepAngle: number;
}

export interface CellGeometry {
    A: Point;
    B: Point;
    C: Point;
    D: Point;
    center: Point;
    topMidpoint: Point;
    bottomMidpoint: Point;
    leftMidpoint: Point;
    rightMidpoint: Point;
}

export type EquilibriumMode = 'mode-i' | 'mode-ii';

export interface ModeIEquilibrium {
    mode: 'mode-i';
    cell: CellGeometry;
    junctions: [Point, Point];
    segments: Segment[];
    plateauRadius: number;
    centralFilmLength: number;
    normalizedForce: number;
}

export interface ModeIIEquilibrium {
    mode: 'mode-ii';
    cell: CellGeometry;
    segments: Segment[];
    arcs: CircularArc[];
    channelCusps: Point[];
    diamondVertices: Point[];
    beta: number;
    rho: number;
    normalizedForce: number;
}

export type EquilibriumGeometry = ModeIEquilibrium | ModeIIEquilibrium;

export interface YieldPoint {
    deltaX: number;
    beta: number | null;
    normalizedForce: number;
    mode: EquilibriumMode;
}

export interface CycleState {
    geometry: EquilibriumGeometry;
    requestedDeltaX: number;
    effectiveDeltaX: number;
    reflected: boolean;
    normalizedForce: number;
    strain: number;
    transitionDeltaX: number;
    yieldPoint: YieldPoint;
    geometryPhi: number;
}

export interface DragState {
    active: boolean;
    type: 'plate' | 'point' | null;
    startMouse: Point;
    startVal: number | Point;
}
