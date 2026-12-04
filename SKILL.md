---
name: animacao-arcane
description: >-
  Produz animações cinematográficas em código no estilo visual, narrativo e de câmera de Arcane (Fortiche),
  combinando Matte Paintings 2.5D segmentadas em camadas RGBA com inpainting, animação híbrida (2s a 12 fps e 1s a 24 fps),
  relighting GLSL dinâmico, VFX pintados em guache/pincel seco, áudio sincronizado e renderização determinística headless
  em TypeScript + Three.js + Playwright + FFmpeg. Use sempre que o usuário pedir animações, vídeos curtos, cenas ou
  trailers no estilo Arcane/Fortiche, 2.5D pictórico ou com estética de pintura animada em código.
---

# Animação Cinematográfica no Estilo Arcane (Fortiche)

Esta skill orienta a criação completa de vídeos animados em código reproduzindo a direção de arte, câmera, cadência e iluminação de **Arcane**, evitando o erro clássico de tentar simular o estilo com primitivas 3D low-poly ou vetores chapados.

**Regra de ouro:** o visual nasce de **pranchas pintadas a óleo/guache (2.5D)** decompostas em **camadas RGBA independentes com fundo preenchido (*inpainting*)**, animadas fisicamente sobre um motor **Three.js + GLSL + VFX de pincel texturizado + render determinístico 24 fps**.

---

## Fluxo Obrigatório em 7 Etapas

### 1. Roteiro & Beat Sheet (`SceneScript`)
Antes de gerar qualquer imagem ou escrever cena:
- Estruture a narrativa em **3 a 5 planos** com contraste térmico entre cortes (ex.: frio Zaun/fábrica → chiaroscuro quente × ciano → impacto/ruptura → aurora dourada).
- Aplique economia verbal, pausas de silêncio antes de viradas (`hold` de 2–6 frames) e o arquétipo luminoso adequado conforme [Bíblia de Estilo Arcane](./references/biblia-de-estilo-arcane.md).
- Tipifique o roteiro usando [types.ts](./templates/engine/types.ts).

### 2. Geração das Pranchas Pintadas Fortiche (`16:9`)
- Gere uma prancha base `16:9` por plano usando o subagente `image-generator` (ou ferramenta equivalente), seguindo os prompts estruturados em [Prompts para Pranchas Fortiche](./references/prompts-pranchas-fortiche.md).
- Regras inegociáveis nos prompts: **zero texto, zero letras, zero marcas d'água**, estilo óleo/guache Fortiche, elementos principais centralizados dentro da faixa ativa cinemascope (`2.33:1`).
- **Inspecione visualmente todas as pranchas geradas com `read_file`** antes de prosseguir. Salve em `public/art/`.

### 3. Mapeamento de Coordenadas & Segmentação RGBA ("Zero Planos Estáticos")
Nunca anime uma prancha inteira como um pôster estático. Decomponha cada pintura em camadas móveis:
1. Gere a grade de coordenadas normalizadas (`0.0..1.0`):
   ```bash
   python3 scripts/debug_grid.py public/art/s01.png public/art/s02.png ... -o out/debug_coords_grid.png
   ```
   (Use [debug_grid.py](./scripts/debug_grid.py)).
2. Leia `out/debug_coords_grid.png` com `read_file` para anotar os polígonos exatos e pivôs de rotação `(nx, ny)` (olhos, pescoço, braço/martelo, metades esquerda/direita de correntes, engrenagens, bandeira, skyline, ponte).
3. Adapte [segment_layers_template.py](./scripts/segment_layers_template.py) para recortar as camadas RGBA com bordas suaves (`feather`) e preencher os fundos atrás de cada elemento removido (`inpaint_diffusion`), salvando em `public/art/layers/` + `out/layers_preview.png`.
4. **Inspecione `out/layers_preview.png` via `read_file` antes de codar as cenas.** Valide que não há vazamento de cores entre camadas nem buracos pretos no fundo.

### 4. Montagem 2.5D & Animação Híbrida (`2s` / `1s`)
Copie os módulos validados para `src/`:
- Motor temporal e câmera: [timeline.ts](./templates/engine/timeline.ts), [cameraRig.ts](./templates/engine/cameraRig.ts)
- Shaders e texturas: [matte25dMaterial.ts](./templates/shaders/matte25dMaterial.ts), [arcaneMaterial.ts](./templates/shaders/arcaneMaterial.ts), [brushTextures.ts](./templates/shaders/brushTextures.ts), [postProcess.ts](./templates/shaders/postProcess.ts)

Regras de posicionamento e animação (ver detalhes e fórmulas em [Câmera, Paralaxe e Cadência](./references/camera-e-cadencia.md)):
- **Escala perspectiva exata:** ao posicionar uma camada na profundidade `z`, aplique `scale = (camZ - z) / camZ` e `pos = (px * scale, py * scale, z)` para alinhamento perfeito no repouso e paralaxe real no *dolly*/*crane*.
- **Preenchimento borda-a-borda (*overscan*):** dimensione a malha base com `width >= 1.06 * 2 * D_max * tan(fov / 2) * (16 / 9)` para nunca aparecerem faixas pretas laterais durante *push-in* ou *handheld*.
- **Cadência Híbrida:** câmera e partículas/estilhaços rodam em **`1s` (24 fps)** via `evaluateArcaneTime(..., "camera", ...)`; engrenagens, respiração, bandeira (`uWindTime`), *line boil* (`uBoilStep`) e atuação rodam em **`2s` (12 fps)** com *holds* expressivos e *overshoot* (`overshootOut`).
- **Relighting dinâmico:** use `uDynamicLightDir`/`uDynamicLightAmp` em `matte25dMaterial.ts` para simular pulsar de forja, fogo ou clarão de impacto sobre a pintura.

### 5. VFX Pictóricos & Pós-Processamento
- Copie [brushVfx.ts](./templates/vfx/brushVfx.ts) e construa o overlay 2D usando exclusivamente **carimbos de guache/fumaça (`makeGouachePuffStamp`)** e **pincel seco (`strokeDryBrushCurve`)** — **nunca** círculos vetoriais lisos nem linhas uniformes de `Canvas2D`.
- Em cenas de impacto: `smear_arc` em pincel seco (`4–5` frames antes do choque) → `1–2` *impact frames* (flash creme com manchas de tinta + frame escuro com raios irregulares de pincel seco) → explosão em camadas de guache + *trauma shake*.
- Finalize com letterbox cinemascope `2.33:1` (`85 px` topo/base em `1280×720`) e cartão Art Deco opcional dentro da área ativa (`y: 85..635`).

### 6. Áudio Sincronizado & Render Determinístico Headless (24 fps)
1. Gere a trilha/SFX em WAV `48 kHz` estéreo sincronizada aos frames exatos de corte, *hold* e impacto usando [generate_audio_template.py](./scripts/generate_audio_template.py).
2. Exponha `window.__renderReady = true`, `window.__totalFrames` e `window.__renderFrame(idx)` após `await Promise.all(...)` de todas as texturas.
3. Renderize os PNGs e compile o MP4 (`libx264 CRF 16` + `AAC 192k`) com [render_video.mjs](./scripts/render_video.mjs).

### 7. QA Quantitativo e Inspeção Visual Obrigatória
Execute [verify_output.py](./scripts/verify_output.py) no MP4 gerado e siga [Checklist de QA Visual](./references/checklist-qa-visual.md):
- Verifique métricas por plano (`Y`, contraste `P95-P5`, `RB`, **`mean_mad > 2.0`** garantindo movimento real).
- **Abra obrigatoriamente via `read_file`** as 3 pranchas geradas (`verification_shots.png`, `verification_motion_proof.png`, `verification_impact_strip.png`). Só declare pronto após inspecionar visualmente cortes, enquadramento, piscadas/golpes e bordas.

---

## Armadilhas Críticas (Nunca Repetir)

1. **Nunca modelar close-ups de rostos com primitivas geométricas 3D (`SphereGeometry`/`BoxGeometry`)** — cria aparência de boneco low-poly que destrói o estilo Fortiche. Use pranchas pintadas 2.5D recortadas em cabeça/torso/pálpebras/mãos.
2. **Máscaras RGB (`numpy`):** sempre dê `np.clip(..., 0, 1)` em **cada** fator antes de multiplicar dois termos de diferença de canal; caso contrário, `negativo × negativo = positivo` vaza pixels de outras cores.
3. **Separar vermelho carmesim de laranja/ouro:** use `r - g * 1.65 - 12.0` (carmesim tem verde muito baixo) para não capturar bordas alaranjadas de objetos dourados.
4. **Pescoço e torso articulados:** nunca suba a máscara do torso até a boca/queixo; pare abaixo do maxilar e preencha apenas um retângulo escuro de sombra do pescoço atrás da cabeça.
5. **WebGL2 Headless:** em `WebGLRenderTarget` com `HalfFloatType`, mantenha `samples: 0` (evita falhas de MSAA+HalfFloat em SwiftShader/Chromium) e adicione `<link rel="icon" href="data:," />` no `index.html`.
6. **Build Vite isolado:** em repositórios com múltiplos experimentos HTML, use `vite.<nome>.config.ts` com `outDir` e porta dedicados.
