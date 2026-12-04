# Câmera, Paralaxe 2.5D e Cadência Híbrida

Especificação matemática implementada em [cameraRig.ts](../templates/engine/cameraRig.ts), [timeline.ts](../templates/engine/timeline.ts) e [matte25dMaterial.ts](../templates/shaders/matte25dMaterial.ts).

---

## 1. Conversão Lente 35mm → FOV Vertical
Para sensor full-frame equivalente (`altura = 24 mm`):
$$\text{fov}_y = 2 \cdot \arctan\left(\frac{24}{2 \cdot f_{\text{mm}}}\right)$$
Exemplos calibrados: `28 mm → 46.4°`, `45 mm → 29.9°`, `56 mm → 24.2°`, `62 mm → 21.9°`.

---

## 2. Preenchimento Borda-a-Borda (*Overscan*)
Dada a distância máxima da câmera `D_max` ao plano `z = 0` durante o plano (início de *push-in* ou fim de *pull-back*), a largura visível do frustum `16:9` é:
$$W_{\text{frustum}} = 2 \cdot D_{\max} \cdot \tan\left(\frac{\text{fov}_y}{2}\right) \cdot \frac{16}{9}$$
Dimensione a malha base com **`W = 1.06 * W_frustum`** e `H = W / 1.79` (razão `1376/768`). Esse `6%` de *overscan* absorve *handheld* e *Dutch angle* sem nunca expor bordas vazias.

---

## 3. Escala Perspectiva e Pivôs por Camada
Para separar camadas em profundidade `z` (`z < 0` atrás, `z > 0` na frente) mantendo o alinhamento exato da pintura original quando a câmera está em `camZ`:
1. Calcule `scale = (camZ - z) / camZ`.
2. Converta o pivô normalizado `(nx, ny)` da grade (`nx: 0..1` esq→dir, `ny: 0..1` topo→base) para espaço local:
   ```ts
   const px = (nx - 0.5) * W;
   const py = (0.5 - ny) * H;
   geo.translate(-px, -py, 0);
   mesh.scale.setScalar(scale);
   mesh.position.set(px * scale, (py + yOffset) * scale, z);
   ```
3. Ao rotacionar `mesh.rotation.z`, a camada gira exatamente em torno do pivô anatômico/mecânico (pescoço, ombro, cabo do martelo, polia no teto).

---

## 4. Handheld Bifrequência e Trauma Shake
Avaliados sempre em **`1s` (24 fps)**:
- **Banda lenta (respiração do operador):** `0.23 Hz` (roll), `0.31 Hz` (yaw), `0.47 Hz` (pitch).
- **Banda rápida (micro-instabilidade orgânica):** `smoothNoise1D` em `3.2 Hz` e `3.7 Hz` + deriva XY em `0.41 / 0.53 Hz`.
- **Trauma Shake (impacto):** `trauma(t) = max(0, 1 - (t - t_hit) / 0.45)`, aplicando `shake = trauma^2` em `19–23.5 Hz`.

---

## 5. Avaliador de Cadência Híbrida (`evaluateArcaneTime`)
- `"camera"` e `"particles_3d"` → `localFrame / 24` (`1s` contínuo).
- `"actor_pose"` e `"vfx_2d"` → `Math.floor(localFrame / 2) * 2 / 24` (`2s` = 12 fps), **travado** dentro de `holdWindows` e promovido automaticamente para `1s` quando `angularVelocityRadPerSec > 3.5`.
- Para poses de reação e golpes: use `overshootOut(t, 0.055)` na subida e `easeInCubic(t)` na descida do golpe.
