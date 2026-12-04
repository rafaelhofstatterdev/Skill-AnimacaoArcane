# Bíblia de Estilo — Roteiro, Câmera, Direção e Luz (Arcane / Fortiche)

Referência condensada das regras invariantes observadas em clipes e trailers oficiais de **Arcane**, calibrada para parametrização em código.

---

## 1. Roteiro e Estrutura Dramática

- **Economia verbal & subtexto:** prefira silêncios (`15%–26%` do plano), olhares e gestos físicos antes de explicar em diálogo.
- **Arco de cena curta (10–50 s):**
  1. **Gancho atmosférico / metáfora** (plano amplo ou detalhe simbólico ancorando o conflito).
  2. **Escala e aproximação íntima** (contraste de valor/cor e preparação física/ocular).
  3. **Virada / Impacto** (antecipação + *hold* de tensão + golpe/ruptura com *impact frames*).
  4. **Botão / Eco final** (corte térmico oposto revelando consequência ou novo horizonte).
- **Contraste térmico entre cortes:** alterne sistematicamente planos frios (`R-B < -10`) contra planos quentes (`R-B > +25`) nas viradas emocionais.

---

## 2. Câmera e Enquadramento

- **Câmera nunca congelada:** mesmo em planos contemplativos, combine *push-in* ou *crane* contínuo com *handheld* orgânico bifrequência (`0.23–0.47 Hz` respiração + `3.2–3.7 Hz` micro-tremor), sempre em **`1s` (24 fps)**.
- **Lentes equivalentes 35 mm:**
  - `24–28 mm`: arquitetura monumental, *crane*, vista zenital.
  - `45–62 mm`: retrato assimétrico (*MCU*) com espaço negativo na direção do olhar.
  - `65–85 mm`: detalhe extremo (*ECU*) em olhos, mãos ou mecanismos sob tensão.
- **Paralaxe de 3 camadas (`FG / MG / BG`):** mantenha elementos de primeiro plano próximos à lente (vigas, correntes, partículas, silhuetas) para separar profundidade durante o movimento da câmera.
- **Formato:** cinemascope `2.33:1` (em `1280×720`, área ativa `1280×550` com barras pretas de `85 px` no topo e na base).

---

## 3. Direção de Cena e Cadência Híbrida (`2s` vs `1s`)

- **Cadência híbrida seletiva em timeline de 24 fps:**
  - **`on 2s` (12 fps — passo de 2 quadros):** engrenagens pesadas, respiração, ondulação de tecido/bandeira, *line boil* em esboços neon, VFX 2D pintados em guache/fogo e atuação sutil.
  - **`on 1s` (24 fps — passo de 1 quadro):** movimento de câmera, poeira/estilhaços voando rápido, objetos balançando em primeiro plano e golpes de ataque após ultrapassar limiar de velocidade (`> 3.5 rad/s`).
- **Ordem fisiológica da reação facial:** olhos ajustam/piscam → cabeça e queixo iniciam o movimento (`overshoot` de `4%–7%`) → ação física com *hold* de `2–4` quadros antes do ataque.
- **Impact frames e smears:** `smear_arc` em pincel seco precedendo o choque → `1–2` *impact frames* de contraste extremo → explosão pintada em camadas opacas de guache com fumaça escura ao redor.

---

## 4. Os 4 Arquétipos de Iluminação e Paleta

| Arquétipo | Luma Alvo (`Y`) | Contraste (`P95-P5`) | Balanço `R-B` | Paleta HEX Principal | Direção de Luz |
| :--- | :---: | :---: | :---: | :--- | :--- |
| **1. Piltover / Fábrica Fria** | `30–110` | `125–210` | `-20` a `-5` | `#7BB6CC`, `#464B4E`, `#182D34`, `#0F1D2B` | Luz lateral/alta atravessando janelões verticais em *god rays* ciano; brasa quente mínima distante. |
| **2. AU / Aurora Dourada** | `60–145` | `160–210` | `+30` a `+60` | `#FFE29A`, `#D4692E`, `#C82328`, `#6B342E` | Sol baixo por trás em contraluz; silhuetas escuras recortadas por *rim light* dourada + translucidez em tecidos. |
| **3. Zaun Íntima / Forja** | `16–75` | `95–170` | `+20` a `+40` | `#FF9233`, `#5594B8`, `#241930`, `#8C2026` | *Chiaroscuro* dividido: *key light* prática quente de um lado contra sombra ameixa/índigo e *rim light* ciano do outro. |
| **4. Ruptura / Neon / Caos** | `15–220` | `150–230` | Extremos | `#050408`, `#E62E2D`, `#F6C343`, `#2B68E8` | Fundo preto quase absoluto com traços de giz/pincel seco em neon carmesim, ouro e cobalto, ou clarões *cel-painted*. |
