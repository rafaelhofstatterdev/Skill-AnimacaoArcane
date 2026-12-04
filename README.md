# Skill-AnimacaoArcane

Skill reutilizável (**`animacao-arcane`**) com todo o fluxo, regras visuais, scripts de segmentação, shaders GLSL, câmera orgânica, VFX em guache/pincel seco e renderizador determinístico para criar animações cinematográficas no estilo de **Arcane (Fortiche)** em código (`TypeScript + Three.js + Playwright + FFmpeg`).

---

## O que esta Skill Ensina ao Agente

1. **Roteiro & Contraste Térmico:** estrutura em 3–5 planos com pausas dramáticas (`hold`), economia verbal e alternância entre arquétipos de cor (Piltover frio, Zaun chiaroscuro, Ruptura neon, Aurora dourada).
2. **Pranchas Pintadas Fortiche (`16:9`):** engenharia de prompts sem texto/marcas d'água e zona segura cinemascope (`2.33:1`).
3. **Decomposição em Camadas RGBA ("Zero Planos Estáticos"):** mapeamento por grade `0..1`, recorte com bordas suaves, separação cromática segura e *inpainting* por difusão de fundo para que engrenagens girem, olhos pisquem, ferramentas desçam, correntes se partam e bandeiras tremulem de verdade.
4. **Motor 2.5D + Cadência Híbrida (`2s` / `1s`):** câmera e partículas a `24 fps`, atuação/VFX/tecido/boil em `12 fps` (`on 2s`), escala perspectiva exata e cálculo de *overscan* para preenchimento 100% borda-a-borda.
5. **VFX Pictóricos & Pós-Processamento:** carimbos procedurais de guache/fumaça e pincel seco (sem vetores lisos), *impact frames*, Kuwahara leve, Sobel seletivo, bloom + halation quente, ACES + grão 24 fps.
6. **QA Quantitativo e Inspeção Visual:** verificação automática de luminância, contraste, `RB`, `mean_mad` por plano e geração de 3 pranchas de inspeção quadro a quadro.

---

## Instalação Rápida (Antigravity / Claude Code / Codex)

```bash
git clone https://github.com/rafaelhofstatterdev/Skill-AnimacaoArcane.git ~/Documents/Codigos/Skill-AnimacaoArcane

# Registrar globalmente (macOS / Linux)
mkdir -p ~/.agents/skills ~/.gemini/config/skills ~/.claude/skills
ln -sfn ~/Documents/Codigos/Skill-AnimacaoArcane ~/.agents/skills/animacao-arcane
ln -sfn ../../../.agents/skills/animacao-arcane ~/.gemini/config/skills/animacao-arcane
ln -sfn ../../.agents/skills/animacao-arcane ~/.claude/skills/animacao-arcane
```

---

## Estrutura do Repositório

- [SKILL.md](SKILL.md) — fluxo completo em 7 etapas e lista de armadilhas críticas.
- [references/](references/) — documentos de aprofundamento (*progressive disclosure*):
  - [biblia-de-estilo-arcane.md](references/biblia-de-estilo-arcane.md)
  - [prompts-pranchas-fortiche.md](references/prompts-pranchas-fortiche.md)
  - [camera-e-cadencia.md](references/camera-e-cadencia.md)
  - [checklist-qa-visual.md](references/checklist-qa-visual.md)
- [scripts/](scripts/) — utilitários executáveis:
  - [debug_grid.py](scripts/debug_grid.py) — grade `0.0..1.0` para mapear pivôs e recortes.
  - [segment_layers_template.py](scripts/segment_layers_template.py) — máscaras, separação neon e *inpainting* de fundo.
  - [generate_audio_template.py](scripts/generate_audio_template.py) — síntese de áudio 48 kHz sincronizado aos quadros.
  - [render_video.mjs](scripts/render_video.mjs) — captura headless 24 fps via Playwright + FFmpeg (`libx264 CRF 16`).
  - [verify_output.py](scripts/verify_output.py) — métricas (`Y`, contraste, `RB`, `mean_mad`) e 3 pranchas de inspeção.
- [templates/](templates/) — módulos TypeScript/GLSL prontos para copiar para `src/`:
  - `engine/` (`types.ts`, `timeline.ts`, `cameraRig.ts`)
  - `shaders/` (`matte25dMaterial.ts`, `arcaneMaterial.ts`, `brushTextures.ts`, `postProcess.ts`)
  - `vfx/` (`brushVfx.ts`)

---

## Pré-requisitos do Ambiente

- **Node.js 20+** (com `three`, `vite`, `typescript`, `playwright-core` no projeto alvo)
- **Python 3.10+** com `pillow` e `numpy`
- **FFmpeg / FFprobe** no `PATH`
- **Chromium / Chrome for Testing** (cache `ms-playwright` ou `/Applications/Google Chrome.app`)
