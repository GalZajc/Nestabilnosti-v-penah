import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, Lock, Pause, Play, RotateCcw, Settings2, Unlock } from 'lucide-react';
import GeometryCanvas from './components/GeometryCanvas';
import { MODEL } from './config';
import { Point } from './types';
import * as Geometry from './utils/math';

export type AnimationMode = 'idle' | 'lattice';
export type SimulationMode = 'ray' | 'plateau';

interface StressCurveProps {
    phi: number;
    filmThicknessRatio: number;
    deltaX: number;
}

const StressCurve: React.FC<StressCurveProps> = ({ phi, filmThicknessRatio, deltaX }) => {
    const width = Geometry.getWidth(MODEL.a);
    const samples = useMemo(() => Array.from({ length: 181 }, (_, index) => {
        const x = width * index / 180;
        const state = Geometry.solveForwardCycle(MODEL.a, phi, filmThicknessRatio, x);
        return {
            x: x / MODEL.a,
            stress: 1.050 * Math.sqrt(phi) * state.normalizedForce,
        };
    }), [filmThicknessRatio, phi, width]);
    const current = Geometry.solveForwardCycle(MODEL.a, phi, filmThicknessRatio, deltaX);
    const currentStress = 1.050 * Math.sqrt(phi) * current.normalizedForce;
    const graph = { left: 27, top: 7, width: 225, height: 82 };
    const yMin = -0.56;
    const yMax = 0.56;
    const mapX = (value: number) => graph.left + value / Math.sqrt(3) * graph.width;
    const mapY = (value: number) => graph.top + (yMax - value) / (yMax - yMin) * graph.height;
    const path = samples.map((point, index) =>
        `${index === 0 ? 'M' : 'L'} ${mapX(point.x).toFixed(3)} ${mapY(point.stress).toFixed(3)}`).join(' ');
    return (
        <svg viewBox="0 0 265 108" className="w-full rounded border border-slate-800 bg-slate-950" aria-label="Krivulja strižne napetosti">
            <line x1={graph.left} y1={mapY(0)} x2={graph.left + graph.width} y2={mapY(0)} stroke="#475569" strokeWidth="0.7" />
            <line x1={graph.left} y1={graph.top} x2={graph.left} y2={graph.top + graph.height} stroke="#475569" strokeWidth="0.7" />
            <path d={path} fill="none" stroke="#22d3ee" strokeWidth="1.2" />
            <circle cx={mapX(deltaX / MODEL.a)} cy={mapY(currentStress)} r="2.4" fill="#f8fafc" stroke="#0891b2" strokeWidth="1" />
            <text x="5" y="13" fill="#94a3b8" fontSize="8">τR/γ</text>
            <text x="231" y="104" fill="#94a3b8" fontSize="8">Δx/a</text>
            <text x={graph.left - 3} y="101" textAnchor="middle" fill="#64748b" fontSize="7">0</text>
            <text x={graph.left + graph.width} y="101" textAnchor="middle" fill="#64748b" fontSize="7">√3</text>
        </svg>
    );
};

function App() {
    const [deltaX, setDeltaX] = useState(0);
    const [pPos, setPPos] = useState<Point>(() => Geometry.calculateAnalyticalSolution(MODEL.a, 0));
    const [animationMode, setAnimationMode] = useState<AnimationMode>('idle');
    const [lockedToSolution, setLockedToSolution] = useState(true);
    const [simulationMode, setSimulationMode] = useState<SimulationMode>('ray');
    const [gasFraction, setGasFraction] = useState<number>(MODEL.initialGasFraction);
    const [filmThicknessRatio, setFilmThicknessRatio] = useState<number>(MODEL.initialFilmThicknessRatio);
    const animationRef = useRef<number | null>(null);
    const maximumAllowedFilmThickness = useMemo(
        () => Math.min(MODEL.maximumFilmThicknessRatio, Geometry.maximumFilmThicknessRatio(gasFraction)),
        [gasFraction],
    );

    const updateGasFraction = useCallback((requested: number) => {
        const constrained = Geometry.clamp(
            requested,
            MODEL.minimumGasFraction,
            MODEL.maximumGasFraction,
        );
        setGasFraction(constrained);
        const maximumThickness = Math.min(
            MODEL.maximumFilmThicknessRatio,
            Geometry.maximumFilmThicknessRatio(constrained),
        );
        setFilmThicknessRatio((current) => Math.min(current, maximumThickness));
    }, []);

    const cycle = useMemo(
        () => Geometry.solveForwardCycle(MODEL.a, gasFraction, filmThicknessRatio, deltaX),
        [deltaX, filmThicknessRatio, gasFraction],
    );

    const updateDeltaX = useCallback((requested: number) => {
        const constrained = Geometry.clamp(requested, 0, Geometry.getWidth(MODEL.a));
        setDeltaX((previous) => {
            if (lockedToSolution || simulationMode === 'plateau') {
                setPPos(Geometry.calculateAnalyticalSolution(MODEL.a, constrained));
            } else {
                const change = constrained - previous;
                setPPos((point) => ({
                    x: point.x + change * point.y / Geometry.getHeight(MODEL.a),
                    y: point.y,
                }));
            }
            return constrained;
        });
    }, [lockedToSolution, simulationMode]);

    const snapToSolution = useCallback(() => {
        setPPos(Geometry.calculateAnalyticalSolution(MODEL.a, deltaX));
        setLockedToSolution(true);
    }, [deltaX]);

    const reset = useCallback(() => {
        setDeltaX(0);
        setPPos(Geometry.calculateAnalyticalSolution(MODEL.a, 0));
        setAnimationMode('idle');
        setLockedToSolution(true);
        setSimulationMode('ray');
        setGasFraction(MODEL.initialGasFraction);
        setFilmThicknessRatio(MODEL.initialFilmThicknessRatio);
        if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
    }, []);

    const toggleLattice = () => setAnimationMode((previous) => previous === 'idle' ? 'lattice' : 'idle');

    useEffect(() => {
        const keyboard = (event: KeyboardEvent) => {
            const element = event.target as HTMLElement;
            if (element.tagName === 'INPUT') return;
            if (event.key.toLowerCase() === 's') snapToSolution();
            if (event.key.toLowerCase() === 'r') reset();
            if (event.key === 'ArrowLeft') updateDeltaX(deltaX - MODEL.a * 0.01);
            if (event.key === 'ArrowRight') updateDeltaX(deltaX + MODEL.a * 0.01);
        };
        window.addEventListener('keydown', keyboard);
        return () => window.removeEventListener('keydown', keyboard);
    }, [deltaX, reset, snapToSolution, updateDeltaX]);

    const geometryMode = cycle.geometry.mode === 'mode-i' ? 'način I' : 'način II';
    const phaseLabel = cycle.reflected ? `${geometryMode}, veja po T1` : geometryMode;
    const normalizedStress = 1.050 * Math.sqrt(gasFraction) * cycle.normalizedForce;

    return (
        <div className="flex h-screen flex-col bg-slate-950 font-sans text-slate-100">
            <header className="relative z-30 flex flex-none items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-2">
                <div className="flex items-center gap-2">
                    <div className="rounded bg-cyan-700 p-1.5"><Calculator size={17} /></div>
                    <h1 className="text-base font-semibold tracking-tight">Strig 2D pene po Princenu</h1>
                </div>
                <span className="font-mono text-[10px] text-slate-500">točne enačbe (1983)</span>
            </header>

            <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
                <div className="relative min-h-[45vh] flex-1 overflow-hidden bg-slate-900">
                    <GeometryCanvas
                        a={MODEL.a}
                        deltaX={deltaX}
                        pPos={pPos}
                        onUpdateDeltaX={updateDeltaX}
                        onUpdateP={(point) => {
                            setPPos(point);
                            setLockedToSolution(false);
                        }}
                        animMode={animationMode}
                        simMode={simulationMode}
                        gasFraction={gasFraction}
                        filmThicknessRatio={filmThicknessRatio}
                    />
                </div>

                <aside className="z-20 flex w-full flex-col gap-4 overflow-y-auto border-l border-slate-800 bg-slate-900 p-4 shadow-xl md:w-80">
                    <section className="space-y-3 border-b border-slate-800 pb-4">
                        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                            <Settings2 size={14} /> Prikaz
                        </h2>
                        <div className="flex rounded border border-slate-800 bg-slate-950 p-1">
                            <button
                                onClick={() => setSimulationMode('ray')}
                                className={`flex-1 rounded px-2 py-1.5 text-[11px] font-semibold ${simulationMode === 'ray' ? 'bg-cyan-700 text-white' : 'text-slate-500'}`}
                            >
                                Konstrukcija 120°
                            </button>
                            <button
                                onClick={() => setSimulationMode('plateau')}
                                className={`flex-1 rounded px-2 py-1.5 text-[11px] font-semibold ${simulationMode === 'plateau' ? 'bg-cyan-700 text-white' : 'text-slate-500'}`}
                            >
                                Tekočinski kanali
                            </button>
                        </div>

                        <label className="block space-y-1">
                            <span className="flex justify-between text-[11px] text-slate-400">
                                <span>Premik Δx/a</span>
                                <span className="font-mono text-cyan-400">{(deltaX / MODEL.a).toFixed(4)}</span>
                            </span>
                            <input
                                type="range"
                                min="0"
                                max={Geometry.getWidth(MODEL.a)}
                                step="0.05"
                                value={deltaX}
                                onChange={(event) => updateDeltaX(Number(event.target.value))}
                                className="h-1.5 w-full cursor-pointer appearance-none rounded bg-slate-700 accent-cyan-500"
                            />
                        </label>

                        {simulationMode === 'plateau' && (
                            <>
                                <label className="block space-y-1">
                                    <span className="flex justify-between text-[11px] text-slate-400">
                                        <span>Plinski delež φ</span>
                                        <span className="font-mono text-cyan-400">{gasFraction.toFixed(4)}</span>
                                    </span>
                                    <input
                                        type="range"
                                        min={MODEL.minimumGasFraction}
                                        max={MODEL.maximumGasFraction}
                                        step={MODEL.gasFractionStep}
                                        value={gasFraction}
                                        onChange={(event) => updateGasFraction(Number(event.target.value))}
                                        className="h-1.5 w-full cursor-pointer appearance-none rounded bg-slate-700 accent-cyan-500"
                                    />
                                </label>
                                <label className="block space-y-1">
                                    <span className="flex justify-between text-[11px] text-slate-400">
                                        <span>Debelina filma h/(2R)</span>
                                        <span className="font-mono text-cyan-400">{filmThicknessRatio.toFixed(4)}</span>
                                    </span>
                                    <input
                                        type="range"
                                        min="0"
                                        max={maximumAllowedFilmThickness}
                                        step={MODEL.filmThicknessRatioStep}
                                        value={filmThicknessRatio}
                                        onChange={(event) => setFilmThicknessRatio(Number(event.target.value))}
                                        className="h-1.5 w-full cursor-pointer appearance-none rounded bg-slate-700 accent-cyan-500"
                                    />
                                    <span className="block text-[9px] text-slate-600">
                                        Fizikalna meja pri izbranem φ: {maximumAllowedFilmThickness.toFixed(4)}
                                    </span>
                                </label>
                            </>
                        )}
                    </section>

                    <section className="space-y-2 border-b border-slate-800 pb-4">
                        <div className="flex gap-2">
                            {simulationMode === 'ray' && (
                                <button
                                    onClick={lockedToSolution ? () => setLockedToSolution(false) : snapToSolution}
                                    className="flex flex-1 items-center justify-center gap-1.5 rounded border border-slate-700 bg-slate-800 px-2 py-2 text-[11px] font-semibold hover:bg-slate-700"
                                >
                                    {lockedToSolution ? <Lock size={13} /> : <Unlock size={13} />}
                                    {lockedToSolution ? 'Odkleni P' : 'Pripni na 120°'}
                                </button>
                            )}
                            <button
                                onClick={toggleLattice}
                                className="flex flex-1 items-center justify-center gap-1.5 rounded border border-cyan-800 bg-cyan-950 px-2 py-2 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-900"
                            >
                                {animationMode === 'lattice' ? <Pause size={13} /> : <Play size={13} />}
                                {animationMode === 'lattice' ? 'Ena celica' : 'Mreža'}
                            </button>
                            <button onClick={reset} title="Ponastavi (R)" className="rounded border border-slate-700 bg-slate-800 px-2 hover:bg-slate-700">
                                <RotateCcw size={14} />
                            </button>
                        </div>
                        <p className="text-[10px] leading-relaxed text-slate-500">Bližnjici: ←/→ za strig, S za rešitev 120°, R za ponastavitev.</p>
                    </section>

                    {simulationMode === 'plateau' && (
                        <section className="space-y-3">
                            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Rezultat</h2>
                            <StressCurve phi={gasFraction} filmThicknessRatio={filmThicknessRatio} deltaX={deltaX} />
                            <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 rounded border border-slate-800 bg-slate-950 p-3 text-[11px]">
                                <dt className="text-slate-500">Konfiguracija</dt><dd className="font-mono text-cyan-300">{phaseLabel}</dd>
                                <dt className="text-slate-500">Strižna deformacija ε</dt><dd className="font-mono">{cycle.strain.toFixed(4)}</dd>
                                <dt className="text-slate-500">τR/γ</dt><dd className={`font-mono ${normalizedStress >= 0 ? 'text-cyan-300' : 'text-rose-300'}`}>{normalizedStress.toFixed(4)}</dd>
                                <dt className="text-slate-500">Ekviv. φ pri h=0</dt><dd className="font-mono">{cycle.geometryPhi.toFixed(4)}</dd>
                                <dt className="text-slate-500">Prehod I→II, Δx/a</dt><dd className="font-mono">{(cycle.transitionDeltaX / MODEL.a).toFixed(4)}</dd>
                                <dt className="text-slate-500">Meja stabilnosti, Δx/a</dt><dd className="font-mono">{(cycle.yieldPoint.deltaX / MODEL.a).toFixed(4)}</dd>
                            </dl>
                            <p className="text-[10px] leading-relaxed text-slate-500">
                                Prikazana je stabilna veja pri naraščajočem strigu. Po meji stabilnosti program izvede T1-preureditev na zrcalno vejo z negativno napetostjo.
                            </p>
                        </section>
                    )}
                </aside>
            </main>
        </div>
    );
}

export default App;
