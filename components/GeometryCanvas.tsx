import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimationMode, SimulationMode } from '../App';
import { COLORS, MODEL, VIEW } from '../config';
import { DragState, Point, Segment } from '../types';
import * as Geometry from '../utils/math';

interface GeometryCanvasProps {
    a: number;
    deltaX: number;
    pPos: Point;
    onUpdateDeltaX: (deltaX: number) => void;
    onUpdateP: (point: Point) => void;
    animMode: AnimationMode;
    simMode: SimulationMode;
    gasFraction: number;
    filmThicknessRatio: number;
}

const toScreen = (point: Point): Point => ({ x: point.x, y: -point.y });

const polylinePath = (points: Point[], close = false): string => {
    if (points.length === 0) return '';
    const screenPoints = points.map(toScreen);
    const commands = screenPoints.map((point, index) =>
        `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(5)} ${point.y.toFixed(5)}`);
    return `${commands.join(' ')}${close ? ' Z' : ''}`;
};

const line = (segment: Segment, key: string, color = COLORS.film) => {
    const start = toScreen(segment.start);
    const end = toScreen(segment.end);
    return (
        <line
            key={key}
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            stroke={color}
            strokeWidth={VIEW.lineWidth}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
        />
    );
};

const plateauBorderBoundary = (junction: Point, endpoints: Point[], radius: number): Point[] => {
    if (radius <= MODEL.geometryTolerance) return [];
    const rays = endpoints
        .map((endpoint) => Geometry.normalize(Geometry.subtract(endpoint, junction)))
        .sort((first, second) => Math.atan2(first.y, first.x) - Math.atan2(second.y, second.x));
    const boundary: Point[] = [];
    for (let index = 0; index < rays.length; index += 1) {
        const first = rays[index];
        const second = rays[(index + 1) % rays.length];
        let angle = Math.atan2(first.x * second.y - first.y * second.x, first.x * second.x + first.y * second.y);
        if (angle <= 0) angle += 2 * Math.PI;
        const halfAngle = angle / 2;
        const tangentDistance = radius / Math.tan(halfAngle);
        const centerDistance = radius / Math.sin(halfAngle);
        const bisector = Geometry.normalize(Geometry.add(first, second));
        const start = Geometry.add(junction, Geometry.scale(first, tangentDistance));
        const end = Geometry.add(junction, Geometry.scale(second, tangentDistance));
        const center = Geometry.add(junction, Geometry.scale(bisector, centerDistance));
        const startAngle = Math.atan2(start.y - center.y, start.x - center.x);
        const endAngle = Math.atan2(end.y - center.y, end.x - center.x);
        let sweep = endAngle - startAngle;
        while (sweep >= 0) sweep -= 2 * Math.PI;
        while (sweep < -Math.PI) sweep += 2 * Math.PI;
        const arcPoints = Array.from({ length: 13 }, (_, arcIndex) => {
            const arcAngle = startAngle + sweep * arcIndex / 12;
            return Geometry.add(center, {
                x: radius * Math.cos(arcAngle),
                y: radius * Math.sin(arcAngle),
            });
        });
        boundary.push(...(index === 0 ? arcPoints : arcPoints.slice(1)));
    }
    return boundary;
};

const GeometryCanvas: React.FC<GeometryCanvasProps> = ({
    a,
    deltaX,
    pPos,
    onUpdateDeltaX,
    onUpdateP,
    animMode,
    simMode,
    gasFraction,
    filmThicknessRatio,
}) => {
    const svgRef = useRef<SVGSVGElement>(null);
    const [dragState, setDragState] = useState<DragState>({
        active: false,
        type: null,
        startMouse: { x: 0, y: 0 },
        startVal: 0,
    });

    const cycle = useMemo(
        () => Geometry.solveForwardCycle(a, gasFraction, filmThicknessRatio, deltaX),
        [a, gasFraction, filmThicknessRatio, deltaX],
    );
    const exactCell = cycle.geometry.cell;
    const manualCell = Geometry.getCellGeometry(a, deltaX);
    const cell = simMode === 'plateau' ? exactCell : manualCell;
    const exactP = Geometry.calculateAnalyticalSolution(a, deltaX);
    const manualQ = Geometry.subtract(Geometry.scale(manualCell.center, 2), pPos);
    const isManualSolution = Geometry.distance(pPos, exactP) < 1.2;

    const manualSegments: Segment[] = [
        { start: pPos, end: manualCell.center },
        { start: pPos, end: manualCell.topMidpoint },
        { start: pPos, end: manualCell.leftMidpoint },
        { start: manualQ, end: manualCell.center },
        { start: manualQ, end: manualCell.bottomMidpoint },
        { start: manualQ, end: manualCell.rightMidpoint },
    ];

    const standardViewBox = VIEW.standardViewBox;
    const currentViewBox = animMode === 'lattice'
        ? {
            x: standardViewBox.x - standardViewBox.width * (VIEW.latticeScale - 1) / 2,
            y: standardViewBox.y - standardViewBox.height * (VIEW.latticeScale - 1) / 2,
            width: standardViewBox.width * VIEW.latticeScale,
            height: standardViewBox.height * VIEW.latticeScale,
        }
        : standardViewBox;

    const latticeOffsets = useMemo(() => {
        const u = { x: Geometry.getWidth(a), y: 0 };
        const v = { x: cell.D.x - cell.A.x, y: -(cell.D.y - cell.A.y) };
        const offsets: Array<{ x: number; y: number; distance: number }> = [];
        for (let i = -VIEW.latticeRadius; i <= VIEW.latticeRadius; i += 1) {
            for (let j = -VIEW.latticeRadius; j <= VIEW.latticeRadius; j += 1) {
                offsets.push({
                    x: i * u.x + j * v.x,
                    y: i * u.y + j * v.y,
                    distance: Math.hypot(i, j),
                });
            }
        }
        return offsets;
    }, [a, cell]);

    const getMouseCoordinates = useCallback((event: MouseEvent | TouchEvent | React.MouseEvent | React.TouchEvent): Point => {
        if (!svgRef.current) return { x: 0, y: 0 };
        const matrix = svgRef.current.getScreenCTM();
        if (!matrix) return { x: 0, y: 0 };
        const touchEvent = 'touches' in event;
        const clientX = touchEvent ? event.touches[0]?.clientX ?? 0 : event.clientX;
        const clientY = touchEvent ? event.touches[0]?.clientY ?? 0 : event.clientY;
        return {
            x: (clientX - matrix.e) / matrix.a,
            y: -(clientY - matrix.f) / matrix.d,
        };
    }, []);

    const startDrag = (event: React.MouseEvent | React.TouchEvent, type: 'plate' | 'point') => {
        if (animMode !== 'idle' || (type === 'point' && simMode === 'plateau')) return;
        event.preventDefault();
        setDragState({
            active: true,
            type,
            startMouse: getMouseCoordinates(event),
            startVal: type === 'plate' ? deltaX : pPos,
        });
    };

    useEffect(() => {
        if (!dragState.active) return undefined;
        const move = (event: MouseEvent | TouchEvent) => {
            if ('touches' in event) event.preventDefault();
            const mouse = getMouseCoordinates(event);
            if (dragState.type === 'plate') {
                const start = dragState.startVal as number;
                onUpdateDeltaX(start + mouse.x - dragState.startMouse.x);
            } else if (dragState.type === 'point') {
                const start = dragState.startVal as Point;
                onUpdateP({
                    x: start.x + mouse.x - dragState.startMouse.x,
                    y: start.y + mouse.y - dragState.startMouse.y,
                });
            }
        };
        const stop = () => setDragState((previous) => ({ ...previous, active: false, type: null }));
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', stop);
        window.addEventListener('touchmove', move, { passive: false });
        window.addEventListener('touchend', stop);
        return () => {
            window.removeEventListener('mousemove', move);
            window.removeEventListener('mouseup', stop);
            window.removeEventListener('touchmove', move);
            window.removeEventListener('touchend', stop);
        };
    }, [dragState, getMouseCoordinates, onUpdateDeltaX, onUpdateP]);

    const renderExactGeometry = (showConstruction: boolean) => {
        const geometry = cycle.geometry;
        if (geometry.mode === 'mode-i') {
            const [upper, lower] = geometry.junctions;
            const upperEndpoints = geometry.segments.slice(0, 3).map((segment) => segment.end);
            const lowerEndpoints = geometry.segments.slice(3, 6).map((segment) => segment.end);
            const upperBorder = plateauBorderBoundary(upper, upperEndpoints, geometry.plateauRadius);
            const lowerBorder = plateauBorderBoundary(lower, lowerEndpoints, geometry.plateauRadius);
            return (
                <>
                    <g>{geometry.segments.map((segment, index) => line(segment, `film-${index}`))}</g>
                    {upperBorder.length > 0 && (
                        <path d={polylinePath(upperBorder, true)} fill={COLORS.liquid} opacity="0.96" />
                    )}
                    {lowerBorder.length > 0 && (
                        <path d={polylinePath(lowerBorder, true)} fill={COLORS.liquidSecondary} opacity="0.96" />
                    )}
                    {showConstruction && (
                        <g fill={COLORS.label} fontFamily="sans-serif" fontSize="9">
                            {[upper, lower].map((point, index) => {
                                const screen = toScreen(point);
                                return <circle key={`junction-${index}`} cx={screen.x} cy={screen.y} r="1.8" fill={COLORS.construction} />;
                            })}
                        </g>
                    )}
                </>
            );
        }

        const channelBoundary = geometry.arcs.flatMap((arc, index) => {
            const points = Geometry.sampleArc(arc, 28);
            return index === 0 ? points : points.slice(1);
        });
        const diamond = [...geometry.diamondVertices, geometry.diamondVertices[0]];
        return (
            <>
                <g>{geometry.segments.map((segment, index) => line(segment, `film-${index}`))}</g>
                <path d={polylinePath(channelBoundary, true)} fill={COLORS.liquid} opacity="0.96" />
                {showConstruction && (
                    <g>
                        <path
                            d={polylinePath(diamond)}
                            fill="none"
                            stroke={COLORS.construction}
                            strokeWidth={VIEW.guideWidth}
                            strokeDasharray="4 3"
                            vectorEffect="non-scaling-stroke"
                        />
                        {geometry.channelCusps.map((point, index) => {
                            const screen = toScreen(point);
                            return <circle key={`cusp-${index}`} cx={screen.x} cy={screen.y} r="1.7" fill={COLORS.construction} />;
                        })}
                    </g>
                )}
            </>
        );
    };

    const renderManualGeometry = (showConstruction: boolean) => (
        <>
            <g>{manualSegments.map((segment, index) => line(segment, `manual-${index}`))}</g>
            {showConstruction && (
                <g>
                    <line
                        x1={toScreen(manualCell.leftMidpoint).x}
                        y1={toScreen(manualCell.leftMidpoint).y}
                        x2={toScreen(manualCell.rightMidpoint).x}
                        y2={toScreen(manualCell.rightMidpoint).y}
                        stroke={COLORS.construction}
                        strokeWidth={VIEW.guideWidth}
                        strokeDasharray="4 3"
                        opacity="0.75"
                        vectorEffect="non-scaling-stroke"
                    />
                    <line
                        x1={toScreen(manualCell.bottomMidpoint).x}
                        y1={toScreen(manualCell.bottomMidpoint).y}
                        x2={toScreen(manualCell.topMidpoint).x}
                        y2={toScreen(manualCell.topMidpoint).y}
                        stroke={COLORS.construction}
                        strokeWidth={VIEW.guideWidth}
                        strokeDasharray="4 3"
                        opacity="0.75"
                        vectorEffect="non-scaling-stroke"
                    />
                </g>
            )}
        </>
    );

    const cellPoints = [cell.A, cell.B, cell.C, cell.D].map(toScreen);
    const cellPolygon = cellPoints.map((point) => `${point.x},${point.y}`).join(' ');
    const pScreen = toScreen(pPos);
    const qScreen = toScreen(manualQ);
    const centerScreen = toScreen(cell.center);
    const topLeft = toScreen(cell.D);
    const topRight = toScreen(cell.C);

    return (
        <div className="relative h-full w-full overflow-hidden bg-slate-900 md:rounded-xl shadow-2xl">
            <svg
                ref={svgRef}
                viewBox={`${currentViewBox.x} ${currentViewBox.y} ${currentViewBox.width} ${currentViewBox.height}`}
                className="h-full w-full cursor-default"
                preserveAspectRatio="xMidYMid meet"
                style={{ transition: 'viewBox 1.2s cubic-bezier(0.4, 0, 0.2, 1)' }}
            >
                {latticeOffsets.map((offset, index) => {
                    const isCenter = offset.distance === 0;
                    const visible = isCenter || animMode === 'lattice';
                    return (
                        <g
                            key={`cell-${index}`}
                            transform={`translate(${offset.x} ${offset.y})`}
                            style={{
                                opacity: visible ? 1 : 0,
                                transition: 'opacity 700ms ease',
                                transitionDelay: `${Math.round(offset.distance * 70)}ms`,
                            }}
                        >
                            <polygon
                                points={cellPolygon}
                                fill={COLORS.frameFill}
                                stroke={COLORS.frame}
                                strokeWidth="0.75"
                                vectorEffect="non-scaling-stroke"
                            />
                            {simMode === 'plateau'
                                ? renderExactGeometry(isCenter)
                                : renderManualGeometry(isCenter)}
                        </g>
                    );
                })}

                {animMode === 'idle' && (
                    <g>
                        {simMode === 'ray' && (
                            <>
                                <g
                                    className="cursor-move"
                                    onMouseDown={(event) => startDrag(event, 'point')}
                                    onTouchStart={(event) => startDrag(event, 'point')}
                                >
                                    <circle cx={pScreen.x} cy={pScreen.y} r="18" fill="transparent" />
                                    <circle
                                        cx={pScreen.x}
                                        cy={pScreen.y}
                                        r={VIEW.pointRadius}
                                        fill={isManualSolution ? COLORS.positive : '#facc15'}
                                    />
                                    <text x={pScreen.x + VIEW.labelOffset} y={pScreen.y - VIEW.labelOffset} fill={COLORS.label} fontSize="9">P</text>
                                </g>
                                <circle cx={qScreen.x} cy={qScreen.y} r={VIEW.pointRadius} fill="#94a3b8" />
                                <text x={qScreen.x + VIEW.labelOffset} y={qScreen.y - VIEW.labelOffset} fill={COLORS.label} fontSize="9">Q</text>
                            </>
                        )}
                        <circle cx={centerScreen.x} cy={centerScreen.y} r="1.8" fill="#94a3b8" />
                        <text x={centerScreen.x + VIEW.labelOffset} y={centerScreen.y - VIEW.labelOffset} fill={COLORS.label} fontSize="9">M</text>
                        <g
                            className="cursor-ew-resize"
                            onMouseDown={(event) => startDrag(event, 'plate')}
                            onTouchStart={(event) => startDrag(event, 'plate')}
                        >
                            <line x1={topLeft.x} y1={topLeft.y} x2={topRight.x} y2={topRight.y} stroke="transparent" strokeWidth="30" />
                            <line
                                x1={topLeft.x}
                                y1={topLeft.y}
                                x2={topRight.x}
                                y2={topRight.y}
                                stroke={COLORS.frame}
                                strokeWidth="2"
                                vectorEffect="non-scaling-stroke"
                            />
                        </g>
                    </g>
                )}
            </svg>
        </div>
    );
};

export default GeometryCanvas;
