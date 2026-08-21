# Princenov model striga 2D pene

Interaktivni prikaz natančno rešuje geometrijo Princenovega modela za monodisperzno dvodimenzionalno peno. Vključuje način I, prehod v način II, stabilnostno mejo, periodični preskok T1 in Princenov popravek za končno debelino filma. Kombinacije deleža plina in debeline filma, ki kršijo geometrijski pogoj obstoja, niso dovoljene.

Vsi fizikalni in numerični parametri so zbrani v `config.ts`; geometrijske enačbe so v `utils/math.ts`. Aplikacija ne uporablja Gemini API-ja in ne potrebuje ključa API.

## Najhitrejši zagon v Windows

Po prenosu repozitorija dvokliknite `Zaženi_aplikacijo.cmd`. Zaganjalnik odpre interaktivni prikaz v privzetem brskalniku. Potreben je samo Node.js; globalna namestitev `pnpm` ni potrebna.

## Razvojni zagon

```powershell
pnpm install
pnpm run dev
```

V brskalniku nato odprite naslov, ki ga izpiše Vite, praviloma `http://localhost:3000/`.

Morebitna napaka zaganjalnika se zapiše v mapo `OUTPUT`.

## Preverjanje in produkcijska gradnja

```powershell
pnpm exec tsc --noEmit
pnpm run build
```

Izvorna koda fizikalnih enačb je v `utils/math.ts`; ob spremembah jo preverimo s TypeScriptovim preverjanjem in produkcijsko gradnjo.
