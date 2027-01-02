# Princenov model striga 2D pene / Instabilities in Liquid Foams

> **🇬🇧 English / Angleška različica**
> - **English seminar paper (PDF — click to read):** [`seminarska/Nestabilnosti_v_penah_EN.pdf`](seminarska/Nestabilnosti_v_penah_EN.pdf) · **LaTeX:** [`Nestabilnosti_v_penah_EN.tex`](seminarska/Nestabilnosti_v_penah_EN.tex) *(AI translation, 1:1 checked, 0 layout errors)*
> - **Slovenian original (PDF & LaTeX):** [`seminarska/Nestabilnosti_v_penah.pdf`](seminarska/Nestabilnosti_v_penah.pdf) · [`seminarska/Nestabilnosti_v_penah.tex`](seminarska/Nestabilnosti_v_penah.tex)
> - **Summary:** Interactive visualization of Princen's 2D monodisperse foam shear model (Mode I, transition to Mode II, stability limit, periodic T1 swap, and finite film-thickness correction) together with the seminar paper on instabilities in liquid foams.
> - **Full English overview:** [`README.en.md`](README.en.md)

<p align="center">
  <img src="seminarska/Images/07_princen_napetost_deformacija.png" alt="Princen model stress-strain curve" width="48%" />
  <img src="seminarska/Images/05_plateaujeva_pravila_3d_v12.png" alt="Plateau's laws in 3D foam" width="48%" />
</p>

---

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
