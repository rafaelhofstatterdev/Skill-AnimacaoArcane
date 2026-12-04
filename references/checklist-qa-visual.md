# Checklist de QA Quantitativo e Inspeção Visual

Nenhuma animação gerada por esta skill deve ser entregue sem passar pelas duas etapas abaixo.

---

## 1. Inspeção de Camadas (`out/layers_preview.png`)
Antes de montar cenas no Three.js, abra `out/layers_preview.png` via `read_file` e confira:
- [ ] Zero vazamento de fundo preto ou de outras cores nos recortes RGBA (especialmente em planos escuros com cores neon).
- [ ] Camada de torso não captura lábios/queixo; existe pescoço/sombra suficiente atrás da cabeça quando ela inclina.
- [ ] Fundos *inpainted* atrás de objetos móveis (martelo, correntes, cabeça, bandeira) não mostram buracos pretos nem contornos rígidos.
- [ ] Pivôs estão dentro da malha sem cortar extremidades (ponta do mastro, tampa do boné, cabeça do martelo).

---

## 2. Métricas do MP4 (`scripts/verify_output.py`)
Execute `python3 scripts/verify_output.py out/video.mp4` e confira:
- [ ] Resolução exata `1280×720`, `fps = 24/1`, duração exata, vídeo H.264 + áudio AAC presentes.
- [ ] **`mean_mad >= 2.0` em TODOS os planos** (garante que nenhum plano ficou como imagem congelada).
- [ ] Contraste dinâmico (`P95 - P5`) saudável (`>= 90` na área ativa `y = 85..635`) e transição térmica clara entre planos (`RB` negativo nos planos frios → `RB` positivo nos planos quentes/aurora).
- [ ] Zero erros de console/404 no Playwright durante a renderização.

---

## 3. Inspeção Visual Obrigatória das 3 Pranchas (`read_file`)
Abra obrigatoriamente com `read_file`:
1. **`verification_shots.png`** (amostra dos 5 planos):
   - [ ] Preenchimento `100%` borda-a-borda dentro da janela `1280×550` (sem faixas laterais vazias).
   - [ ] Topos de cabeça, chapéus e pontas de bandeira não estão cortados pela barra superior de `85 px`.
   - [ ] Tipografia final legível e posicionada dentro da faixa inferior ativa (`y < 635`).
2. **`verification_motion_proof.png`** (progressão por plano):
   - [ ] Engrenagens/elementos mecânicos giram visivelmente entre o primeiro e o último quadro do plano.
   - [ ] Piscada de olhos e movimento de braço/cabeça são visíveis no retrato.
   - [ ] Objetos de impacto atingem o alvo e rompem/separam fisicamente as camadas seguintes.
3. **`verification_impact_strip.png`** (tira 1:1 de 16 quadros consecutivos no clímax):
   - [ ] *Smear arc* tem textura de pincel seco alinhada à trajetória real do golpe.
   - [ ] *Impact frames* (1–2 quadros) estouram o contraste sem usar vetores lisos de borda dura.
   - [ ] Explosão final usa camadas opacas irregulares de guache + fumaça escura ao redor.
