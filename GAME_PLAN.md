# 🐸 Canais do Brejo — GAME PLAN

> Jogo 3D de navegador · **Three.js 0.188 + Vite 8** · modelos low-poly `.glb` gerados por scripts Python do Blender.
> **Meta:** escopo compacto, *terminável hoje*. Tudo que não estiver neste documento está **fora do escopo**.

---

## 0. Status do ambiente (verificado em 24/12/2026)

| Ferramenta | Status | Versão / Caminho |
|---|---|---|
| `node` | ✅ OK | v26.13.0 — `C:\Program Files\nodejs\node.exe` |
| `npm` | ✅ OK | 11.20.0 |
| `git` | ✅ OK | 2.56.1 — `...\AppData\Local\Programs\MinGit\cmd\git.exe` |
| `gh` | ✅ OK | 2.106.1 — logado como `davi12000pra-pixel` (escopos `repo`, `workflow`) ¹ |
| `blender` | ❌ **NÃO ENCONTRADO** | Nem no PATH, nem em `Program Files`, `LocalAppData\Programs`, Steam, Scoop, Menu Iniciar, Área de Trabalho ou registro |
| Vite + Three.js | ✅ OK | `npm run build` passou (vite 8.4.6, three 0.188.0) |

¹ O `gh` só funciona fora do sandbox (o sandbox bloqueia leitura de `%APPDATA%\GitHub CLI\config.yml`). Comandos `gh` vão pedir sua aprovação.

> [!IMPORTANT]
> **Bloqueio para o Prompt 2:** o Blender precisa estar instalado. Opções:
> 1. Instalar o Blender 4.x (ex.: `winget install BlenderFoundation.Blender`, ou baixar em blender.org) — posso rodar o `winget` se você autorizar; **ou**
> 2. Me passar o caminho exato do `blender.exe` (ex.: versão portátil em outra pasta); **ou**
> 3. Definir a variável `BLENDER_PATH` — o `npm run models` já procura nela primeiro.
>
> Enquanto isso, o `AssetManager` usa **placeholders coloridos** para qualquer `.glb` ausente, então o jogo nunca quebra por falta de modelo.

---

## 1. Conceito

Uma cidade abandonada afundou num **pântano sombrio**. Telhados viraram ilhas, ruas viraram canais, e **clãs de goblins e duendes** tomaram as ruínas. O jogador é um sucateiro que usa a **Ilha Central** como base e explora os canais numa **jangada** (depois um **barco de sucata**) para derrotar os três chefes e expulsar o **Rei do Lodo**.

- **Câmera:** terceira pessoa, ângulo alto (≈ 55°), orbitável com o mouse — ângulo alto evita oclusão sem precisar de colisão de câmera.
- **Visual:** low-poly com cores chapadas (sem texturas), névoa verde-escura, luz da lua + lanternas. Sem sombras dinâmicas pesadas (no máximo 1 luz com sombra, opcional).
- **Duração alvo:** 20–30 minutos para zerar.

---

## 2. Mapa — 4 setores conectados

Mundo de **200 × 200 m**, origem no centro. Sem terreno com relevo: **cada área de terra é um piso plano** (altura fixa), a água é um plano em `y = 0`.

```mermaid
flowchart LR
    IC["🏝️ Ilha Central<br/>base segura"] -- "Canal Leste<br/>(livre)" --> DO["⚓ Zona das Docas<br/>FÁCIL · Chefe Sucateiro"]
    IC -- "Canal Sul<br/>Barreira de Entulho" --> BS["🏚️ Bairro Submerso<br/>MÉDIO · Duende Alquimista"]
    IC -- "Canal Norte<br/>Névoa Venenosa" --> FL["🏰 Forte do Lodo<br/>DIFÍCIL · Rei do Lodo"]
```

```
                 N (‑Z)
          ┌───────────────────┐
          │   FORTE DO LODO   │  centro (0, ‑70) · 36×36 m
          └─────────┬─────────┘
                    │ Canal Norte (névoa)
 ┌──────────┐   ┌───┴───┐   Canal Leste   ┌──────────────┐
 │ mata     │   │ ILHA  │═════════════════│  DOCAS       │ centro (65, 0) · 34×30 m
 │ fechada  │   │CENTRAL│                 │              │
 └──────────┘   └───┬───┘ raio 18 m       └──────────────┘
                    │ Canal Sul (entulho)
          ┌─────────┴─────────┐
          │ BAIRRO SUBMERSO   │  centro (0, 70) · 40×36 m
          └───────────────────┘
                 S (+Z)
```

Ao redor da Ilha Central há uma **lagoa navegável** (anel de raio 18→30 m). Canais têm **8 m de largura** e são retos (no máximo uma curva) — fáceis de navegar e de colidir. As bordas do mundo são "mata fechada" (árvores mortas + colisor de borda).

### 2.1 Setores

| # | Setor | Dificuldade | A pé | De barco | Conteúdo |
|---|---|---|---|---|---|
| 1 | **Ilha Central** | Segura (sem inimigos) | Ilha inteira | Lagoa ao redor | 3 NPCs, **Forja**, **Estaleiro**, **Farol**, Fogueira (cura total), doca principal |
| 2 | **Zona das Docas** | Fácil | Píeres e armazém | Bacia do porto | Goblins Saqueadores, sucata abundante, arena do **Chefe Sucateiro** (píer grande) |
| 3 | **Bairro Submerso** | Médio | Telhados ligados por pontes | Ruas alagadas | Goblins + Duendes Atiradores, madeira e cogumelos, arena do **Duende Alquimista** (praça elevada) |
| 4 | **Forte do Lodo** | Difícil | Pátio e muralhas | Fosso | Goblins Brutamontes + Duendes, arena do **Rei do Lodo** (sala do trono) |

Cada setor tem **exatamente 1 doca de embarque** (ponto seguro de respawn/`R`).

### 2.2 Progressão (gates)

```mermaid
flowchart TD
    A["Início: Jangada"] --> B["Docas: derrotar Chefe Sucateiro"]
    B -->|"Engrenagem Mestra"| C["Estaleiro: Barco de Sucata<br/>(com aríete)"]
    C -->|"quebra Barreira de Entulho"| D["Bairro Submerso: derrotar Duende Alquimista"]
    D -->|"Frasco Alquímico"| E["Farol aceso<br/>(dissipa a Névoa Venenosa)"]
    E --> F["Forte do Lodo: derrotar Rei do Lodo"]
    F -->|"Coroa do Lodo"| G["🏆 Vitória"]
```

| Gate | Requisito | Onde |
|---|---|---|
| Barco de Sucata | Engrenagem Mestra + 10 Sucata + 8 Madeira | Estaleiro (NPC Construtora) |
| Barreira de Entulho | Estar no Barco de Sucata e encostar na barreira | Canal Sul |
| Farol aceso | Frasco Alquímico + 5 Cogumelos | Farol (NPC Faroleira) |
| Névoa Venenosa | Some quando o Farol está aceso (antes disso: colisor que bloqueia + aviso) | Canal Norte |

---

## 3. Gameplay

### 3.1 Controles

| Tecla | A pé | No barco |
|---|---|---|
| `W A S D` | Andar | Acelerar / ré / virar |
| Mouse (arrastar) | Orbitar câmera | Orbitar câmera |
| `Espaço` / clique | Atacar (golpe em arco frontal) | — |
| `Shift` | Esquiva curta (i‑frames 0,3 s) | Turbo curto |
| `E` | Interagir / coletar / embarcar | Desembarcar (só em doca) |
| `Q` | Comer cogumelo (+2 HP) | Comer cogumelo |
| **`R`** | **Emergência: voltar à doca segura** | **Emergência: voltar à doca segura** |
| `Esc` | Pausa (Continuar / Salvar / Novo Jogo) | Pausa |

### 3.2 Jogador e combate
- **Vida:** 10 HP (5 corações). Morte → reaparece na doca da Ilha Central **sem perder inventário** (anti-frustração).
- **Armas (Forja, NPC Ferreiro):**

| Nível | Arma | Dano | Custo |
|---|---|---|---|
| 1 | Cano Enferrujado | 1 | inicial |
| 2 | Espada de Sucata | 2 | 8 Sucata + 4 Madeira |
| 3 | Cutelo do Brejo | 3 | 15 Sucata + 6 Madeira + 4 Cogumelos (requer chefe 2 derrotado) |

- **No barco o jogador é invulnerável** e não ataca (barco = transporte, não combate). Mantém o código simples.

### 3.3 Materiais (com respawn)

| Material | Onde aparece | Respawn | Uso |
|---|---|---|---|
| Sucata | Docas (muito), Forte | 60 s | Armas, barco |
| Madeira Podre | Bairro (muito), Docas, Ilha | 60 s | Armas, barco |
| Cogumelo Brilhante | Bairro, Forte | 90 s | Cura (`Q`), Farol, arma Nv3 |

Coleta: aproximar + `E` (instantâneo). Nó coletado some e reaparece após o timer. Timers **não** são salvos — ao carregar o jogo, todos os nós estão disponíveis (simples e generoso).

### 3.4 Inimigos comuns

| Inimigo | HP | Comportamento | Setores |
|---|---|---|---|
| Goblin Saqueador | 3 | Persegue e golpeia corpo a corpo | Docas, Bairro |
| Duende Atirador | 2 | Mantém distância (6–10 m), arremessa garrafas de lodo | Bairro, Forte |
| Goblin Brutamontes | 6 | Lento, golpe forte telegrafado (0,8 s) | Forte |

IA = máquina de estados mínima: `IDLE → CHASE → ATTACK → RETURN`. Raio de **coleira (leash)** de 15 m em volta do spawn: passou disso, volta. Respawn de inimigo comum: **45 s** após morrer, só se o jogador estiver a > 25 m do ponto.

### 3.5 Chefes (uma vez só; flag salva)

| Chefe | HP | Padrões | Drop |
|---|---|---|---|
| **Chefe Sucateiro** (Docas) | 20 | Investida em linha (telegrafada 1 s) · leque de 3 sucatas · aos 50% chama 2 goblins | Engrenagem Mestra |
| **Duende Alquimista** (Bairro) | 30 | Teletransporta entre 4 pontos fixos · frascos que criam poças tóxicas (4 s) · fica atordoado 2 s após 3 frascos (janela de dano) | Frasco Alquímico |
| **Rei do Lodo** (Forte) | 45 | **Fase 1:** clava em área (círculo telegrafado) + onda de lodo em anel (esquivar com `Shift`) · **Fase 2 (<50%):** chama goblins + mãos de lodo em pontos telegrafados | Coroa do Lodo → **Vitória** |

Arenas **não trancam o jogador**. Se o jogador sair do raio da arena por 5 s (ou apertar `R`), o chefe volta ao centro e **recupera toda a vida**. O chefe nunca sai da arena (coleira rígida).

### 3.6 NPCs (Ilha Central)

| NPC | Função |
|---|---|
| Ferreiro Brasa | Forja: upgrades de arma |
| Construtora Lia | Estaleiro: Barco de Sucata |
| Faroleira Dona Neblina | Farol + narradora: diz o próximo objetivo |

Diálogo = caixa de texto simples com 1–3 falas + botão de ação (sem árvore de diálogo).

### 3.7 HUD
Corações · contadores de Sucata/Madeira/Cogumelo · texto de **objetivo atual** · prompt "`E` — interagir" · minimapa 2D simples (desenhado a partir da grade de colisão) · aviso "Preso? Aperte **R**" · ícone de "salvo ✓".

---

## 4. 🛡️ Regras rígidas anti‑travamento

> [!IMPORTANT]
> Estas regras são **obrigatórias** em todos os prompts de implementação. Nenhuma física de malha, nenhum motor de física externo.

1. **Colisão 2D própria no plano XZ.** Sem colisão por malha. O `.glb` é só visual.
2. **Grade de navegação (navgrid)** de 1 célula = 1 m (200 × 200), gerada em código a partir de formas simples (retângulos e círculos) na inicialização. Tipos de célula: `0 bloqueado`, `1 terra`, `2 água`, `3 doca` (terra **e** água).
   - A pé: só entra em `1` ou `3`. De barco: só em `2` ou `3`.
3. **Obstáculos extras** (casas, árvores, barris) = apenas **círculos** e **AABBs** (caixas alinhadas aos eixos). Nada de caixas rotacionadas.
4. **Movimento por eixo com deslizamento:** testa X e Z separadamente → o jogador desliza em paredes em vez de grudar.
5. **Sub‑passos:** `dt` limitado a 0,05 s; movimento dividido em passos ≤ 0,25 m (impossível atravessar parede).
6. **Depenetração:** após mover, se estiver dentro de um colisor, empurra para fora (até 3 iterações). Se ainda inválido → volta à `lastValidPosition`.
7. **`lastValidPosition`** atualizada a cada 0,5 s quando a posição é válida.
8. **Detector de travamento:** input de movimento ativo por 2 s com deslocamento < 0,1 m → mostra "Preso? Aperte **R**".
9. **Botão `R` (emergência):** funciona a pé, no barco e durante chefes. Cooldown 3 s. Teleporta jogador **e barco** para a **doca desbloqueada mais próxima**, zera velocidade, cancela aggro dos inimigos e dá 1 s de invulnerabilidade.
10. **Guarda automática:** posição `NaN`, fora dos limites do mapa ou `y < -5` → executa `R` sozinho.
11. **Embarque/desembarque só em docas** (raio 3 m), com *snap* para posições fixas e pré‑validadas. Nunca se desce do barco em lugar arbitrário.
12. **Pisos planos:** altura fixa por área; escadas e rampas são só decoração.
13. **Inimigos** usam a mesma colisão + coleira; se ficarem parados 3 s tentando andar → teleportam ao spawn.
14. **Projéteis** têm vida máxima de 3 s e somem ao tocar célula bloqueada.
15. **Pausa automática** quando a aba perde o foco (`visibilitychange`), evitando saltos de `dt`.
16. Todos os pontos de spawn são **validados contra a navgrid** na inicialização (erro no console se algum estiver inválido).

---

## 5. 💾 Auto‑save (`localStorage`)

- **Chave:** `canais-do-brejo:save:v1`
- **Quando salva:** a cada 30 s · ao chegar numa doca · ao derrotar chefe · ao fabricar/melhorar algo · no `beforeunload`.
- **Nunca salva a posição bruta** — só o `lastDockId`. Ao carregar, o jogador nasce na doca (impossível carregar preso).
- **Leitura segura:** `JSON.parse` em `try/catch` + validação de campos + migração por `version`. Save corrompido → copiado para `...:backup` e começa jogo novo.
- **Menu inicial:** `Continuar` (se houver save) · `Novo Jogo` (confirmação antes de apagar).

```json
{
  "version": 1,
  "hp": 10,
  "inventory": { "sucata": 0, "madeira": 0, "cogumelo": 0 },
  "keyItems": { "engrenagem": false, "frasco": false, "coroa": false },
  "weaponLevel": 1,
  "boatLevel": 1,
  "flags": { "bossSucateiro": false, "bossAlquimista": false, "bossReiLodo": false,
             "barreiraQuebrada": false, "farolAceso": false },
  "lastDockId": "doca_central",
  "playtimeSec": 0
}
```

---

## 6. Arquitetura técnica

```
canais-do-brejo/
├─ index.html · vite.config.js · package.json · GAME_PLAN.md
├─ blender_scripts/          ← Prompt 2 (Python/bpy)
│  ├─ run_blender.mjs        ✅ já criado (localiza o Blender e roda build_all.py)
│  ├─ lib_common.py          reset da cena, paleta de materiais, helpers, export_glb()
│  ├─ build_characters.py    jogador, inimigos, NPCs, chefes
│  ├─ build_vehicles.py      jangada, barco de sucata
│  ├─ build_structures.py    docas, forja, estaleiro, farol, casas, forte…
│  ├─ build_props.py         natureza, recursos, itens, armas, projéteis
│  └─ build_all.py           roda tudo + relatório (arquivos, triângulos, tamanho)
├─ public/models/            ← saída dos .glb
└─ src/
   ├─ main.js                ✅ bootstrap (cena de teste)
   ├─ style.css              ✅
   ├─ core/   AssetManager.js ✅ · Game.js · Input.js · SaveSystem.js · Events.js
   ├─ world/  World.js · NavGrid.js · Colliders.js · Water.js · sectors/{ilhaCentral,docas,bairroSubmerso,forteLodo}.js
   ├─ entities/ Player.js · Boat.js · Enemy.js · Boss.js · NPC.js · ResourceNode.js · Projectile.js
   ├─ systems/ Combat.js · Crafting.js · Progression.js · Respawn.js · Unstuck.js
   └─ ui/     HUD.js · Dialog.js · Menu.js · Minimap.js
```

- **Dados dos setores** (posições de docas, recursos, inimigos, colisores) ficam em arquivos `sectors/*.js` como objetos simples — fácil de ajustar sem mexer na lógica.
- **Animação procedural** em Three.js (balanço de braços/pernas, flutuação do barco) usando **nomes das partes** dos modelos — evita depender de armatures/rigs exportados do Blender (fonte comum de bugs).
- **Orçamento:** personagem ≤ 1.500 tris · chefe ≤ 3.000 · estrutura ≤ 2.500 · prop ≤ 300. Instâncias repetidas via `clone()` (geometria compartilhada); `InstancedMesh` para juncos/vitórias‑régias.

---

## 7. Convenções dos `.glb` (contrato Blender ↔ Three.js)

| Regra | Valor |
|---|---|
| Escala | 1 unidade = 1 metro |
| Eixos | Exportar com `export_yup=True` (Y para cima no Three.js) |
| Origem | Centro da **base** do objeto (pé no chão em `y = 0`) |
| Frente | Modelo olhando para **+Z** |
| Materiais | Principled BSDF, só cor base (+ emissão onde indicado); nomes `mat_*`; sem texturas |
| Partes nomeadas (personagens) | `body`, `head`, `arm_L`, `arm_R`, `leg_L`, `leg_R` (+ `weapon_socket` vazio na mão direita) |
| Partes nomeadas (barcos) | `hull`, `mast`/`motor` (opcional) |
| Emissivos | `mat_lamp` (farol, lanternas, cogumelos, olhos dos goblins) |
| Exportação | Formato GLB, modificadores aplicados, sem câmeras/luzes, sem animações |

---

## 8. 📦 Lista exata de `.glb` a gerar no Prompt 2 (40 arquivos)

Todos em `public/models/`.

### Personagens — `build_characters.py` (10)
| Arquivo | Descrição |
|---|---|
| `player.glb` | Sucateiro com capuz, mochila de sucata |
| `goblin.glb` | Goblin Saqueador verde, orelhas pontudas, olhos emissivos |
| `goblin_bruto.glb` | Goblin Brutamontes, grande, ombreiras de lata |
| `duende.glb` | Duende Atirador, pequeno, chapéu cônico, bolsa de garrafas |
| `npc_ferreiro.glb` | Ferreiro Brasa, avental, barba |
| `npc_construtora.glb` | Construtora Lia, chapéu de palha, martelo nas costas |
| `npc_faroleira.glb` | Faroleira Dona Neblina, capa longa, lampião |
| `boss_sucateiro.glb` | Chefe Sucateiro, armadura de placas de sucata, ~2,2 m |
| `boss_alquimista.glb` | Duende Alquimista, manto, frascos emissivos no cinto |
| `boss_rei_lodo.glb` | Rei do Lodo, massa de lodo com coroa, clava, ~3,5 m |

### Veículos — `build_vehicles.py` (2)
| Arquivo | Descrição |
|---|---|
| `jangada.glb` | Toras amarradas + remo |
| `barco_sucata.glb` | Casco de chapas, motor improvisado, aríete na proa |

### Estruturas — `build_structures.py` (12)
| Arquivo | Descrição |
|---|---|
| `doca.glb` | Píer modular 4×8 m com estacas |
| `forja.glb` | Fornalha de tijolos + bigorna (brasa emissiva) |
| `estaleiro.glb` | Rampa de madeira + armação de barco |
| `farol.glb` | Torre de pedra com `mat_lamp` no topo (acende via código) |
| `fogueira.glb` | Fogueira de cura com pedras |
| `casa_ruina.glb` | Casa abandonada, telhado quebrado (Docas/Ilha) |
| `casa_submersa.glb` | Casa afundada até o 2º andar, telhado caminhável |
| `ponte_madeira.glb` | Ponte de tábuas 2×6 m entre telhados |
| `barreira_entulho.glb` | Pilha de entulho que bloqueia o Canal Sul |
| `muralha_forte.glb` | Segmento de muralha 8 m (modular) |
| `portao_forte.glb` | Portão do Forte do Lodo |
| `trono_lodo.glb` | Trono escorrendo lodo (arena final) |

### Natureza e decoração — `build_props.py` (6)
| Arquivo | Descrição |
|---|---|
| `arvore_morta.glb` | Árvore seca retorcida |
| `juncos.glb` | Tufo de juncos/taboas |
| `vitoria_regia.glb` | Folha flutuante |
| `lanterna_poste.glb` | Poste com lanterna emissiva |
| `barril.glb` | Barril enferrujado |
| `caixote.glb` | Caixote de madeira |

### Recursos coletáveis — `build_props.py` (3)
| Arquivo | Descrição |
|---|---|
| `recurso_sucata.glb` | Monte de engrenagens e chapas |
| `recurso_madeira.glb` | Pilha de tábuas podres |
| `recurso_cogumelo.glb` | Cogumelos brilhantes (emissivos) |

### Itens, armas e projéteis — `build_props.py` (7)
| Arquivo | Descrição |
|---|---|
| `arma_cano.glb` | Cano Enferrujado (Nv1) |
| `arma_espada_sucata.glb` | Espada de Sucata (Nv2) |
| `arma_cutelo_brejo.glb` | Cutelo do Brejo (Nv3) |
| `item_engrenagem.glb` | Engrenagem Mestra (drop chefe 1) |
| `item_frasco.glb` | Frasco Alquímico (drop chefe 2) |
| `item_coroa.glb` | Coroa do Lodo (drop chefe 3) |
| `projetil_garrafa.glb` | Garrafa de lodo (duendes e Alquimista) |

> Água, névoa, chão das ilhas, céu e poças tóxicas são gerados **em código** no Three.js (planos/shaders simples), não como `.glb`.

---

## 9. Roteiro de prompts

| Prompt | Entrega | Pronto quando… |
|---|---|---|
| **1 (este)** | Ambiente verificado, projeto base, `GAME_PLAN.md` | ✅ build passa · plano aprovado |
| **2** | Scripts Blender + 40 `.glb` + galeria de modelos para conferência | `npm run models` gera todos os arquivos sem erro |
| **3** | Núcleo: loop, input, navgrid, 4 setores, câmera, jogador a pé, jangada, embarque, `R`, auto‑save | Dá para andar e navegar por todo o mapa sem travar |
| **4** | Coleta + respawn, NPCs, Forja, Estaleiro, Farol, gates, HUD, minimapa | Progressão completa jogável (sem combate) |
| **5** | Combate, 3 inimigos, 3 chefes, morte/respawn, tela de vitória | Jogo zerável do início ao fim |
| **6** | Polimento: sons procedurais (WebAudio), atmosfera, balanceamento, deploy no GitHub Pages via `gh` | Link público funcionando |

## 10. Definição de "pronto" (checklist final)
- [ ] Zerar o jogo em 20–30 min sem nenhum travamento que o `R` não resolva
- [ ] Recarregar a página em qualquer momento mantém o progresso
- [ ] 60 FPS em notebook comum (≤ 150 draw calls, ≤ 150 mil triângulos visíveis)
- [ ] Jogo roda mesmo com `.glb` ausente (placeholders)
- [ ] `npm run build` sem erros

## 11. Fora do escopo (não fazer hoje)
Multiplayer · mundo aberto maior · terreno com relevo · física realista de água · inventário em grade · árvore de diálogos · sistema de níveis/XP · mobile/touch · rigs e animações esqueléticas exportadas do Blender.
