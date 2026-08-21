import {
    CellGeometry,
    CircularArc,
    CycleState,
    EquilibriumGeometry,
    ModeIEquilibrium,
    ModeIIEquilibrium,
    Point,
    Segment,
    YieldPoint,
} from '../types';
import { MODEL } from '../config';

const SQRT3 = Math.sqrt(3);
const HALF_PI = Math.PI / 2;
const BETA_MIN = Math.PI / 3;
const BETA_MAX = Math.PI / 2;

export const clamp = (value: number, min: number, max: number): number =>
    Math.max(min, Math.min(max, value));

export const add = (p: Point, q: Point): Point => ({ x: p.x + q.x, y: p.y + q.y });
export const subtract = (p: Point, q: Point): Point => ({ x: p.x - q.x, y: p.y - q.y });
export const scale = (p: Point, factor: number): Point => ({ x: p.x * factor, y: p.y * factor });
export const midpoint = (p: Point, q: Point): Point => scale(add(p, q), 0.5);
export const length = (p: Point): number => Math.hypot(p.x, p.y);
export const distance = (p: Point, q: Point): number => length(subtract(q, p));
export const normalize = (p: Point): Point => {
    const magnitude = length(p);
    if (magnitude <= MODEL.geometryTolerance) return { x: 0, y: 0 };
    return scale(p, 1 / magnitude);
};

export const rotateRadians = (p: Point, angle: number): Point => {
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    return {
        x: cosine * p.x - sine * p.y,
        y: sine * p.x + cosine * p.y,
    };
};

export const rotateVector = (p: Point, angleDegrees: number): Point =>
    rotateRadians(p, angleDegrees * Math.PI / 180);

export const getHeight = (a: number): number => 1.5 * a;
export const getWidth = (a: number): number => SQRT3 * a;
export const getInitialTopLeftX = (a: number): number => -getWidth(a) / 2;

export const getCellGeometry = (a: number, deltaX: number): CellGeometry => {
    const width = getWidth(a);
    const height = getHeight(a);
    const A = { x: 0, y: 0 };
    const B = { x: width, y: 0 };
    const D = { x: -width / 2 + deltaX, y: height };
    const C = { x: D.x + width, y: height };
    return {
        A,
        B,
        C,
        D,
        center: midpoint(A, C),
        topMidpoint: midpoint(D, C),
        bottomMidpoint: midpoint(A, B),
        leftMidpoint: midpoint(A, D),
        rightMidpoint: midpoint(B, C),
    };
};

/** Exact solution of the two 120-degree constraints for the upper junction P. */
export const calculateAnalyticalSolution = (a: number, deltaX: number): Point => {
    const a2 = a * a;
    const denominator = 2 * (9 * a2 + deltaX * deltaX);
    return {
        x: deltaX * (15 * a2 + deltaX * deltaX) / denominator,
        y: 18 * a2 * a / denominator,
    };
};

/** Plateau-border radius, Princen Eq. (2). */
export const calculateRadius = (a: number, phi: number): number => {
    const boundedPhi = clamp(phi, MODEL.minimumGasFraction, 1);
    const coefficient = Math.sqrt((3 * SQRT3 / 2) / (2 * SQRT3 - Math.PI));
    return a * coefficient * Math.sqrt(Math.max(0, 1 - boundedPhi));
};

/** Finite-film correction, Princen Eq. (60). */
export const maximumFilmThicknessRatio = (phi: number): number => {
    const boundedPhi = clamp(phi, MODEL.minimumGasFraction, 1);
    return Math.max(0, (1 / Math.sqrt(boundedPhi) - 1) / 1.050);
};

export const effectiveGasFraction = (phi: number, filmThicknessRatio: number): number => {
    const boundedPhi = clamp(phi, MODEL.minimumGasFraction, 1);
    const boundedThickness = Math.max(0, filmThicknessRatio);
    const maximumThickness = maximumFilmThicknessRatio(boundedPhi);
    if (boundedThickness > maximumThickness + MODEL.geometryTolerance) {
        throw new RangeError(
            "The finite-film state is outside Eq. (60): h/(2R)="
            + boundedThickness + " exceeds " + maximumThickness + ".",
        );
    }
    // Eq. (60) uses phi^h for the actual finite-thickness system and phi for
    // the zero-thickness system with the same bubble shape.  We therefore
    // invert the published relation to obtain the geometry-equivalent phi.
    const denominator = 1 / Math.sqrt(boundedPhi) - 1.050 * boundedThickness;
    return clamp(1 / (denominator * denominator), MODEL.minimumGasFraction, 1);
};

const reflectPointForComplementaryCell = (point: Point, a: number): Point => ({
    x: getWidth(a) - point.x,
    y: point.y,
});

const reflectCell = (cell: CellGeometry, a: number): CellGeometry => ({
    A: reflectPointForComplementaryCell(cell.B, a),
    B: reflectPointForComplementaryCell(cell.A, a),
    C: reflectPointForComplementaryCell(cell.D, a),
    D: reflectPointForComplementaryCell(cell.C, a),
    center: reflectPointForComplementaryCell(cell.center, a),
    topMidpoint: reflectPointForComplementaryCell(cell.topMidpoint, a),
    bottomMidpoint: reflectPointForComplementaryCell(cell.bottomMidpoint, a),
    leftMidpoint: reflectPointForComplementaryCell(cell.rightMidpoint, a),
    rightMidpoint: reflectPointForComplementaryCell(cell.leftMidpoint, a),
});

const reflectSegment = (segment: Segment, a: number): Segment => ({
    start: reflectPointForComplementaryCell(segment.start, a),
    end: reflectPointForComplementaryCell(segment.end, a),
});

const reflectArc = (arc: CircularArc, a: number): CircularArc => ({
    start: reflectPointForComplementaryCell(arc.start, a),
    end: reflectPointForComplementaryCell(arc.end, a),
    center: reflectPointForComplementaryCell(arc.center, a),
    radius: arc.radius,
    sweepAngle: -arc.sweepAngle,
});

export const modeIEquilibrium = (a: number, phi: number, deltaX: number): ModeIEquilibrium => {
    const cell = getCellGeometry(a, deltaX);
    const upper = calculateAnalyticalSolution(a, deltaX);
    const lower = scale(cell.center, 2);
    lower.x -= upper.x;
    lower.y -= upper.y;

    const segments: Segment[] = [
        { start: upper, end: cell.center },
        { start: upper, end: cell.topMidpoint },
        { start: upper, end: cell.leftMidpoint },
        { start: lower, end: cell.center },
        { start: lower, end: cell.bottomMidpoint },
        { start: lower, end: cell.rightMidpoint },
    ];
    const topDirection = subtract(cell.topMidpoint, upper);
    const normalizedForce = Math.abs(topDirection.x) / Math.max(length(topDirection), MODEL.geometryTolerance);

    return {
        mode: 'mode-i',
        cell,
        junctions: [upper, lower],
        segments,
        plateauRadius: calculateRadius(a, phi),
        centralFilmLength: distance(upper, lower),
        normalizedForce,
    };
};

export const transitionDeltaX = (a: number, phi: number): number => {
    if (phi >= 1 - MODEL.geometryTolerance) return getWidth(a);
    const targetLength = 2 * calculateRadius(a, phi) / SQRT3;
    let low = 0;
    let high = getWidth(a);
    for (let iteration = 0; iteration < MODEL.maximumIterations; iteration += 1) {
        const mid = (low + high) / 2;
        const centralLength = modeIEquilibrium(a, phi, mid).centralFilmLength;
        if (centralLength > targetLength) low = mid;
        else high = mid;
        if (high - low < MODEL.bisectionTolerance * a) break;
    }
    return (low + high) / 2;
};

interface ModeIIParameters {
    beta: number;
    rho: number;
    f1: number;
    f2: number;
    alpha: number;
    deltaX: number;
    normalizedForce: number;
}

/** Sequential evaluation of Princen Eqs. (27)-(36). */
export const modeIIParameters = (a: number, phi: number, beta: number): ModeIIParameters => {
    const boundedBeta = clamp(beta, BETA_MIN, BETA_MAX);
    const rho = a * Math.sqrt((3 * SQRT3) / (8 * Math.sin(boundedBeta) - 2 * Math.PI))
        * Math.sqrt(Math.max(0, 1 - phi));
    const rhoSafe = Math.max(rho, MODEL.geometryTolerance * a);
    const qOverRho = (SQRT3 / 2) / (rhoSafe / a);
    const f2OverRho = -Math.sin(boundedBeta)
        + Math.sqrt(Math.max(0, qOverRho * qOverRho - Math.cos(boundedBeta) ** 2));
    const f1OverRho = ((SQRT3 / 2) * qOverRho * qOverRho
        - Math.sin(boundedBeta) - f2OverRho)
        / (f2OverRho * Math.sin(boundedBeta) + 1);
    const pOverRho = Math.sqrt(f1OverRho * f1OverRho
        + 2 * f1OverRho * Math.sin(boundedBeta) + 1);
    const alpha1 = Math.acos(clamp(Math.cos(boundedBeta) / pOverRho, -1, 1)) - boundedBeta / 2;
    const alpha2 = Math.acos(clamp(Math.cos(boundedBeta) / qOverRho, -1, 1)) - boundedBeta / 2;
    const alpha = alpha1 + alpha2;
    const deltaX = a * (SQRT3 / 2 - 1.5 / Math.tan(alpha));
    const normalizedForce = Math.sin(alpha2 - boundedBeta / 2);
    return {
        beta: boundedBeta,
        rho,
        f1: f1OverRho * rho,
        f2: f2OverRho * rho,
        alpha,
        deltaX,
        normalizedForce,
    };
};

export const yieldPoint = (a: number, phi: number): YieldPoint => {
    if (phi >= 1 - MODEL.geometryTolerance) {
        const equilibrium = modeIEquilibrium(a, 1, getWidth(a));
        return {
            deltaX: getWidth(a),
            beta: null,
            normalizedForce: equilibrium.normalizedForce,
            mode: 'mode-i',
        };
    }

    let left = BETA_MIN;
    let right = BETA_MAX;
    const inverseGoldenRatio = (Math.sqrt(5) - 1) / 2;
    let beta1 = right - inverseGoldenRatio * (right - left);
    let beta2 = left + inverseGoldenRatio * (right - left);
    let value1 = modeIIParameters(a, phi, beta1).deltaX;
    let value2 = modeIIParameters(a, phi, beta2).deltaX;
    for (let iteration = 0; iteration < MODEL.maximumIterations; iteration += 1) {
        if (value1 < value2) {
            left = beta1;
            beta1 = beta2;
            value1 = value2;
            beta2 = left + inverseGoldenRatio * (right - left);
            value2 = modeIIParameters(a, phi, beta2).deltaX;
        } else {
            right = beta2;
            beta2 = beta1;
            value2 = value1;
            beta1 = right - inverseGoldenRatio * (right - left);
            value1 = modeIIParameters(a, phi, beta1).deltaX;
        }
        if (right - left < MODEL.goldenSectionTolerance) break;
    }
    const beta = (left + right) / 2;
    const parameters = modeIIParameters(a, phi, beta);
    return {
        deltaX: parameters.deltaX,
        beta,
        normalizedForce: parameters.normalizedForce,
        mode: 'mode-ii',
    };
};

const solveStableBeta = (a: number, phi: number, deltaX: number, upperBeta: number): number => {
    let low = BETA_MIN;
    let high = upperBeta;
    for (let iteration = 0; iteration < MODEL.maximumIterations; iteration += 1) {
        const mid = (low + high) / 2;
        const predicted = modeIIParameters(a, phi, mid).deltaX;
        if (predicted < deltaX) low = mid;
        else high = mid;
        if (high - low < MODEL.bisectionTolerance) break;
    }
    return (low + high) / 2;
};

const clockwiseArc = (start: Point, end: Point, center: Point, radius: number): CircularArc => {
    const startAngle = Math.atan2(start.y - center.y, start.x - center.x);
    const endAngle = Math.atan2(end.y - center.y, end.x - center.x);
    let sweepAngle = endAngle - startAngle;
    while (sweepAngle >= 0) sweepAngle -= 2 * Math.PI;
    while (sweepAngle < -Math.PI) sweepAngle += 2 * Math.PI;
    return { start, end, center, radius, sweepAngle };
};

export const modeIIEquilibrium = (a: number, phi: number, beta: number): ModeIIEquilibrium => {
    const parameters = modeIIParameters(a, phi, beta);
    const cell = getCellGeometry(a, parameters.deltaX);
    const { rho, f1, f2 } = parameters;

    const topVector = subtract(cell.topMidpoint, cell.center);
    const localTopAngle = Math.atan2(-f1 * Math.cos(beta), rho + f1 * Math.sin(beta));
    const theta = Math.atan2(topVector.y, topVector.x) - localTopAngle;
    const e1 = { x: Math.cos(theta), y: Math.sin(theta) };
    const e2 = rotateRadians(e1, beta);
    const topNormal = rotateRadians(e2, -HALF_PI);
    const leftNormal = rotateRadians(e1, HALF_PI);

    const cuspTop = add(cell.center, scale(e1, rho));
    const cuspLeft = add(cell.center, scale(e2, rho));
    const cuspBottom = subtract(cell.center, scale(e1, rho));
    const cuspRight = subtract(cell.center, scale(e2, rho));

    const vertexTopLeft = add(cell.center, scale(add(e1, e2), rho));
    const vertexBottomLeft = add(cell.center, scale(subtract(e2, e1), rho));
    const vertexBottomRight = subtract(cell.center, scale(add(e1, e2), rho));
    const vertexTopRight = add(cell.center, scale(subtract(e1, e2), rho));

    // The two independent film lengths are checked by construction against the cell midpoints.
    const computedTop = add(cuspTop, scale(topNormal, f1));
    const computedLeft = add(cuspLeft, scale(leftNormal, f2));
    if (distance(computedTop, cell.topMidpoint) > 1e-5 * a
        || distance(computedLeft, cell.leftMidpoint) > 1e-5 * a) {
        throw new Error('Mode-II geometry failed its endpoint consistency check.');
    }

    const cusps = [cuspTop, cuspLeft, cuspBottom, cuspRight];
    const vertices = [vertexTopLeft, vertexBottomLeft, vertexBottomRight, vertexTopRight];
    const arcs = [
        clockwiseArc(cuspTop, cuspLeft, vertexTopLeft, rho),
        clockwiseArc(cuspLeft, cuspBottom, vertexBottomLeft, rho),
        clockwiseArc(cuspBottom, cuspRight, vertexBottomRight, rho),
        clockwiseArc(cuspRight, cuspTop, vertexTopRight, rho),
    ];
    const segments: Segment[] = [
        { start: cuspTop, end: cell.topMidpoint },
        { start: cuspLeft, end: cell.leftMidpoint },
        { start: cuspBottom, end: cell.bottomMidpoint },
        { start: cuspRight, end: cell.rightMidpoint },
    ];

    return {
        mode: 'mode-ii',
        cell,
        segments,
        arcs,
        channelCusps: cusps,
        diamondVertices: vertices,
        beta,
        rho,
        normalizedForce: parameters.normalizedForce,
    };
};

const reflectEquilibrium = (geometry: EquilibriumGeometry, a: number): EquilibriumGeometry => {
    if (geometry.mode === 'mode-i') {
        return {
            ...geometry,
            cell: reflectCell(geometry.cell, a),
            junctions: geometry.junctions.map((point) => reflectPointForComplementaryCell(point, a)) as [Point, Point],
            segments: geometry.segments.map((segment) => reflectSegment(segment, a)),
        };
    }
    return {
        ...geometry,
        cell: reflectCell(geometry.cell, a),
        segments: geometry.segments.map((segment) => reflectSegment(segment, a)),
        arcs: geometry.arcs.map((arc) => reflectArc(arc, a)),
        channelCusps: geometry.channelCusps.map((point) => reflectPointForComplementaryCell(point, a)),
        diamondVertices: geometry.diamondVertices.map((point) => reflectPointForComplementaryCell(point, a)),
    };
};

const positiveStableGeometry = (
    a: number,
    phi: number,
    deltaX: number,
    transition: number,
    yieldState: YieldPoint,
): EquilibriumGeometry => {
    if (phi >= 1 - MODEL.geometryTolerance || deltaX <= transition + MODEL.geometryTolerance * a) {
        return modeIEquilibrium(a, phi, deltaX);
    }
    const upperBeta = yieldState.beta ?? BETA_MAX;
    const beta = solveStableBeta(a, phi, deltaX, upperBeta);
    return modeIIEquilibrium(a, phi, beta);
};

/**
 * Stable configuration during one monotonically increasing shear cycle.
 * At the yield point the equilibrium branch ends; the topology then jumps to
 * the mirror-related negative-stress branch described by Princen's Fig. 10.
 */
export const solveForwardCycle = (
    a: number,
    nominalPhi: number,
    filmThicknessRatio: number,
    deltaX: number,
): CycleState => {
    const width = getWidth(a);
    const requestedDeltaX = clamp(deltaX, 0, width);
    const geometryPhi = effectiveGasFraction(nominalPhi, filmThicknessRatio);
    const transition = transitionDeltaX(a, geometryPhi);
    const yieldState = yieldPoint(a, geometryPhi);
    const reflected = requestedDeltaX > yieldState.deltaX + MODEL.geometryTolerance * a;
    const effectiveDeltaX = reflected ? width - requestedDeltaX : requestedDeltaX;
    const positiveGeometry = positiveStableGeometry(
        a,
        geometryPhi,
        effectiveDeltaX,
        transition,
        yieldState,
    );
    const geometry = reflected ? reflectEquilibrium(positiveGeometry, a) : positiveGeometry;
    const normalizedForce = reflected
        ? -positiveGeometry.normalizedForce
        : positiveGeometry.normalizedForce;
    return {
        geometry,
        requestedDeltaX,
        effectiveDeltaX,
        reflected,
        normalizedForce,
        strain: 2 * requestedDeltaX / (3 * a),
        transitionDeltaX: transition,
        yieldPoint: yieldState,
        geometryPhi,
    };
};

export const sampleArc = (arc: CircularArc, count = 24): Point[] => {
    const startAngle = Math.atan2(arc.start.y - arc.center.y, arc.start.x - arc.center.x);
    return Array.from({ length: count + 1 }, (_, index) => {
        const angle = startAngle + arc.sweepAngle * index / count;
        return add(arc.center, { x: arc.radius * Math.cos(angle), y: arc.radius * Math.sin(angle) });
    });
};

// Compatibility aliases retained for the manual 120-degree construction mode.
export const addPoints = add;
export const subPoints = subtract;
export const scalePoint = scale;
export const midPoint = midpoint;
export const mirrorPoint = (point: Point, center: Point): Point => subtract(scale(center, 2), point);
