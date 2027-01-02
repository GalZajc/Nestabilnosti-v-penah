# Instabilities in Liquid Foams & Princen 2D Foam Shear Model

**[Slovenian README](README.md)** · **[English PDF](seminarska/Nestabilnosti_v_penah_EN.pdf)** · **[English LaTeX](seminarska/Nestabilnosti_v_penah_EN.tex)** · **[Slovenian PDF](seminarska/Nestabilnosti_v_penah.pdf)** · **[Slovenian LaTeX](seminarska/Nestabilnosti_v_penah.tex)**

> **Note:** `seminarska/Nestabilnosti_v_penah_EN.tex` is an AI-generated English translation of the original Slovenian seminar paper and has not yet been manually proofread.

## Interactive Visualization

This repository also contains a React/Vite interactive visualization of **Princen's model for a monodisperse 2D foam under shear**:
- Mode I, Mode I → Mode II transition, stability limit, and periodic T1 topological swap.
- Princen correction for finite film thickness.
- All physical and numerical parameters are centralized in `config.ts`; geometry equations live in `utils/math.ts`.

### Quick Start (Windows)
Double-click `Zaženi_aplikacijo.cmd` (requires only Node.js).

### Development
```powershell
pnpm install
pnpm run dev
```

<p align="center">
  <img src="seminarska/Images/07_princen_napetost_deformacija.png" alt="Princen stress-strain diagram" width="48%" />
  <img src="seminarska/Images/05_plateaujeva_pravila_3d_v12.png" alt="Plateau laws 3D" width="48%" />
</p>
