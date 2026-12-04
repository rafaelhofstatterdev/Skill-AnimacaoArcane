# Guia de Prompts para Pranchas Pintadas Fortiche (`16:9`)

Use este guia ao acionar o subagente `image-generator` para produzir as pranchas base que serão segmentadas em camadas RGBA.

---

## Regras Invariantes de Todo Prompt

1. **Estilo explícito:** `"widescreen 16:9 cinematic illustration in the exact hand-painted oil-and-gouache style of Fortiche's Arcane (Netflix/Riot), visible brushwork, NOT smooth 3D plastic, NOT flat anime"`.
2. **Proibição de artefatos:** `"Constraints: NO text, NO letters, NO numbers, NO logos, NO watermarks"`.
3. **Zona segura cinemascope (`2.33:1`):** mantenha cabeças, olhos, armas, emblemas e topos de bandeira dentro dos **`76%` centrais na vertical** (`y: 0.12..0.88`), pois a máscara `85 px` topo/base cobre os `11.8%` extremos em `1280×720`.
4. **Separabilidade para recorte (`segment_layers`):**
   - Peça contraste claro entre o sujeito principal e o fundo (por *rim light* ou neblina atmosférica);
   - Em cenas de ação (ex.: martelo e corrente), evite que o martelo já esteja colado no objeto antes do impacto — peça `"just before impact"` para conseguir separar as camadas com folga;
   - Em abstrações neon sobre preto (`#050408`), peça **cores puras bem distintas por elemento** (ex.: punho em carmesim `#E62E2D`, emblema em ouro `#F6C343`, raios em azul cobalto `#2B68E8`) para permitir segmentação cromática automática perfeita.

---

## Modelos Prontos por Arquétipo de Plano

### Modelo A — Cenário Arquitetônico / Fábrica (Plano Geral)
> `Generate a widescreen 16:9 cinematic illustration in the exact hand-painted oil-and-gouache matte painting style of Fortiche's Arcane (Netflix/Riot). Scene: Monumental Gothic-Art-Deco industrial interior with worn iron/bronze gears emerging from atmospheric mist, towering vertical arched windows pouring cool teal-cyan volumetric god rays (#7BB6CC, #0F1D2B), and a subtle warm distant furnace glow (#C84B28) in the lower-right. Rich visible brushwork, layered depth, key shapes inside central horizontal cinemascope band. NO people, NO text, NO watermarks.`

### Modelo B — Retrato Chiaroscuro (Close-Up / MCU)
> `Generate a widescreen 16:9 cinematic close-up portrait in the exact hand-painted style of Fortiche's Arcane (Netflix/Riot). Subject positioned slightly left of center looking right, angular facial planes with visible oil/gouache skin brushwork, expressive eyes with warm amber fire catchlights, gripping [prop] near shoulder. Lighting: extreme chiaroscuro — warm orange-gold key light (#FF9233) from below-right sculpting half the face, deep cool plum-indigo shadow (#241930) on the left with a crisp cyan rim light (#5594B8) along the jawline and hat/hair. Dark blurred bokeh background. Keep head and hat cleanly inside central horizontal cinemascope band. NO text, NO watermarks.`

### Modelo C — Ação Macro / Objeto Sob Tensão (ECU)
> `Generate a widescreen 16:9 dramatic extreme close-up painting in the exact hand-painted style of Fortiche's Arcane at a subtle Dutch angle. Scene: [objeto tensionado] stretched across [superfície escura marcada], glowing amber fissures at the center, while [ferramenta/arma] enters diagonally from upper-right just before impact with subtle motion-brush streaks. High-contrast chiaroscuro, cold slate-blue rim vs fiery warm center, visible oil/gouache brushwork. NO text, NO watermarks.`

### Modelo D — Ruptura Gráfica / Neon em Fundo Preto
> `Generate a widescreen 16:9 abstract psychological graphic frame on a pure pitch-black void (#050408), inspired by the raw dry-brush/chalk neon sequence in Arcane Season 2. Subject: raw dry-brush strokes forming [sujeito central] in black silhouette outlined with pure crimson-red (#E62E2D), encircled by [símbolo] in pure electric gold (#F6C343) and cobalt-blue (#2B68E8) radiating energy cracks. Raw chalk texture, organic varying stroke width, centered in cinemascope band. NO text, NO letters, NO watermarks.`

### Modelo E — Aurora / Plano Épico Coletivo (Wide)
> `Generate a widescreen 16:9 epic low-angle matte painting in the exact hand-painted style of Fortiche's Arcane. Scene: Asymmetric heroic group in dark rim-lit silhouette on an elevated steel viaduct bridge, central figure raising [bandeira/objeto] rippling in wind with warm solar translucency. Background: hazy industrial/city skyline under a blazing golden-amber sunrise (#F6E3A7, #D4692E) piercing oil-painted clouds with diagonal god rays. Keep dark bridge structure in lower fifth and flagpole tip inside central 80% height. NO text, NO watermarks.`
