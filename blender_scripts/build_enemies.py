"""
build_enemies.py — Inimigo comum e os 3 chefões com silhuetas bem marcantes:
  goblin_grunt.glb    (goblin saqueador comum, ~1.25 m, orelhas grandes, olhos amarelos emissivos)
  boss_scrap.glb      (Chefe Sucateiro blindado, ~2.35 m, ombreiras de barril/sucata, garra e serra)
  boss_alchemist.glb  (Duende Alquimista, ~2.0 m, capuz/chapéu pontudo, mochila tanque brilhante verde/ciano)
  boss_king.glb       (Rei do Lodo numa engenhoca a vapor blindada com chaminés, caldeira brilhante e coroa, ~3.4 m)

Frente = -Y (Blender) -> +Z (Three.js). Origem no chão (z = 0).
Partes nomeadas para animação procedural no Three.js:
  goblin_grunt / boss_scrap / boss_alchemist: body, head, arm_L, arm_R, leg_L, leg_R
  boss_king: chassis, body, head, arm_L, arm_R, smokestacks
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_common import MB, root, empty, main_single  # noqa: E402


# ============================================================ GOBLIN COMUM
def build_goblin_grunt(mats):
    R = root("goblin_grunt")

    # pernas curtas arqueadas
    for side, sx in (("L", 1), ("R", -1)):
        x = 0.13 * sx
        mb = MB(mats)
        mb.box((0.12, 0.13, 0.30), (x, 0.02, 0.32), rot=(8, 0, 0), mat="skin_goblin", bevel=0.02)
        mb.box((0.14, 0.22, 0.12), (x, -0.04, 0.08), mat="leather_d", bevel=0.02)
        mb.build(f"leg_{side}", parent=R, pivot=(x, 0, 0.45))

    # tronco curvado com trapos e cinto de sucata
    mb = MB(mats)
    mb.box((0.38, 0.28, 0.42), (0, 0.02, 0.68), rot=(12, 0, 0), mat="cloth_rag", bevel=0.04)
    mb.box((0.40, 0.30, 0.08), (0, 0.0, 0.52), mat="leather_d")
    mb.box((0.10, 0.04, 0.08), (0, -0.16, 0.52), mat="rust")
    mb.box((0.26, 0.05, 0.20), (0, -0.14, 0.72), rot=(12, 0, 0), mat="rust_d", bevel=0.01)  # placa no peito
    mb.build("body", parent=R, pivot=(0, 0, 0.55))

    # cabeça grande, nariz adunco, orelhas bem pontudas, olhos brilhantes
    mb = MB(mats)
    mb.sphere(0.21, (0, -0.06, 1.05), mat="skin_goblin", segs=10, rings=7, scale=(1.05, 1.0, 0.92))
    mb.cone(0.065, 0.22, (0, -0.28, 1.02), rot=(105, 0, 0), mat="skin_goblin_d", segs=5)      # nariz
    for sx in (1, -1):
        # orelhas pontudas enormes (silhueta imediata de goblin!)
        mb.cone(0.08, 0.36, (0.31 * sx, -0.02, 1.09), rot=(0, -75 * sx, 15 * sx), mat="skin_goblin", segs=5)
        # olhos emissivos amarelos
        mb.sphere(0.042, (0.085 * sx, -0.23, 1.08), mat="glow_eye_y", segs=6, rings=4)
        mb.box((0.11, 0.04, 0.03), (0.085 * sx, -0.24, 1.13), rot=(0, 18 * sx, 0), mat="skin_goblin_d")  # sobrancelha
    # elmo de panela/balde enferrujado torto
    mb.cyl(0.21, 0.14, (0.02, -0.04, 1.21), rot=(8, -12, 0), mat="rust", segs=9, r2=0.17)
    mb.build("head", parent=R, pivot=(0, -0.04, 0.90))

    # braços compridos + porrete de sucata na mão direita
    for side, sx in (("L", 1), ("R", -1)):
        x = 0.26 * sx
        mb = MB(mats)
        mb.box((0.11, 0.11, 0.42), (x, -0.04, 0.66), rot=(15, 0, 8 * sx), mat="skin_goblin", bevel=0.02)
        mb.box((0.13, 0.13, 0.08), (x, -0.07, 0.56), mat="leather_d")
        if side == "R":
            # clava de cano + pregos na mão
            mb.cyl(0.03, 0.52, (x, -0.26, 0.48), rot=(80, 0, 0), mat="wood_dark", segs=6)
            mb.cyl(0.07, 0.22, (x, -0.48, 0.44), rot=(80, 0, 0), mat="rust", segs=6)
            mb.gear(0.09, 0.03, (x, -0.52, 0.44), rot=(80, 0, 0), mat="iron", teeth=6)
        mb.build(f"arm_{side}", parent=R, pivot=(x, 0.0, 0.84))

    return R


# ============================================================ CHEFE 1: SUCATEIRO BLINDADO
def build_boss_scrap(mats):
    R = root("boss_scrap")

    # pernas blindadas pesadas
    for side, sx in (("L", 1), ("R", -1)):
        x = 0.34 * sx
        mb = MB(mats)
        mb.box((0.36, 0.42, 0.62), (x, 0, 0.54), mat="rust_d", bevel=0.04)
        mb.box((0.40, 0.46, 0.16), (x, -0.03, 0.52), mat="iron", bevel=0.02)     # joelheira
        mb.box((0.42, 0.56, 0.24), (x, -0.06, 0.14), mat="iron", bevel=0.03)     # bota blindada
        mb.build(f"leg_{side}", parent=R, pivot=(x, 0, 0.85))

    # torso maciço (caldeira/barril blindado com placas amarelas e núcleo quente)
    mb = MB(mats)
    mb.cyl(0.68, 1.05, (0, 0.05, 1.38), mat="rust", segs=10, scale=(1.1, 0.9, 1.0))
    mb.box((1.22, 0.88, 0.22), (0, 0.0, 0.92), mat="iron", bevel=0.03)           # cinturão
    mb.box((0.88, 0.14, 0.58), (0, -0.56, 1.44), mat="yellow_paint", bevel=0.03)  # peitoral de aviso
    mb.box((0.68, 0.16, 0.12), (0, -0.59, 1.56), mat="dark")
    mb.box((0.68, 0.16, 0.12), (0, -0.59, 1.32), mat="dark")
    # grade com fornalha acesa no peito
    mb.cyl(0.18, 0.08, (0, -0.60, 1.44), rot=(90, 0, 0), mat="glow_fire", segs=8)
    mb.torus(0.20, 0.04, (0, -0.62, 1.44), rot=(90, 0, 0), mat="iron", segs=8, tube=4)
    # escapamento duplo nas costas
    for sx in (-0.34, 0.34):
        mb.cyl(0.11, 1.15, (sx, 0.62, 1.98), rot=(-12, 0, 0), mat="iron", segs=7)
        mb.cyl(0.14, 0.12, (sx, 0.74, 2.52), rot=(-12, 0, 0), mat="rust_d", segs=7)
        mb.cyl(0.09, 0.02, (sx, 0.75, 2.58), rot=(-12, 0, 0), mat="glow_ember", segs=7)
    # grande engrenagem nas costas
    mb.gear(0.45, 0.10, (0, 0.66, 1.38), rot=(90, 0, 0), mat="brass", teeth=10)
    mb.build("body", parent=R, pivot=(0, 0, 1.0))

    # cabeça (elmo de soldador com visor vermelho brilhante + orelhas de goblin saindo pelos lados)
    mb = MB(mats)
    mb.cyl(0.32, 0.44, (0, -0.06, 2.12), mat="iron", segs=10)
    mb.cyl(0.34, 0.10, (0, -0.06, 2.34), mat="rust", segs=10)
    mb.box((0.40, 0.12, 0.14), (0, -0.35, 2.14), mat="glow_red")                 # visor emissivo
    mb.box((0.44, 0.08, 0.04), (0, -0.39, 2.14), mat="iron")                     # barra do visor
    for sx in (1, -1):
        mb.cone(0.09, 0.38, (0.44 * sx, -0.05, 2.14), rot=(0, -80 * sx, 0), mat="skin_goblin", segs=5)
        mb.cone(0.07, 0.28, (0.22 * sx, -0.04, 2.48), rot=(0, -25 * sx, 0), mat="steel", segs=5)  # chifres de metal
    mb.build("head", parent=R, pivot=(0, -0.04, 1.92))

    # braço esquerdo: ombreira enorme + escudo-garra de sucata
    mb = MB(mats)
    mb.sphere(0.42, (0.94, 0.0, 1.82), mat="rust", segs=9, rings=6, scale=(1.0, 1.1, 0.95))
    mb.box((0.32, 0.34, 0.72), (0.96, -0.06, 1.24), mat="iron", bevel=0.03)
    # escudo/placa de para-choque
    mb.box((0.18, 0.85, 0.95), (1.16, -0.22, 1.08), rot=(0, 0, -10), mat="rust_d", bevel=0.04)
    mb.box((0.20, 0.65, 0.14), (1.18, -0.22, 1.08), rot=(0, 0, -10), mat="yellow_paint")
    mb.build("arm_L", parent=R, pivot=(0.86, 0, 1.78))

    # braço direito: ombreira gigante + martelo-serra circular gigante
    mb = MB(mats)
    mb.sphere(0.44, (-0.94, 0.0, 1.82), mat="rust_d", segs=9, rings=6, scale=(1.0, 1.1, 0.95))
    mb.box((0.32, 0.34, 0.72), (-0.96, -0.08, 1.24), mat="iron", bevel=0.03)
    # cabo + disco de serra / engrenagem mortal
    mb.cyl(0.07, 1.45, (-0.98, -0.68, 0.92), rot=(82, 0, 0), mat="iron", segs=6)
    mb.gear(0.48, 0.09, (-0.98, -1.35, 0.84), rot=(0, 90, 0), mat="steel", teeth=12)
    mb.cyl(0.16, 0.14, (-0.98, -1.35, 0.84), rot=(0, 90, 0), mat="glow_amber", segs=8)
    mb.build("arm_R", parent=R, pivot=(-0.86, 0, 1.78))

    empty("boss_core_light", (0, -0.7, 1.44), parent=R)
    return R


# ============================================================ CHEFE 2: DUENDE ALQUIMISTA
def build_boss_alchemist(mats):
    R = root("boss_alchemist")

    # pernas (botas sob o manto)
    for side, sx in (("L", 1), ("R", -1)):
        x = 0.19 * sx
        mb = MB(mats)
        mb.box((0.18, 0.28, 0.34), (x, -0.03, 0.18), mat="leather_d", bevel=0.03)
        mb.build(f"leg_{side}", parent=R, pivot=(x, 0, 0.42))

    # corpo com manto roxo longo + mochila-tanque alquímica brilhante!
    mb = MB(mats)
    mb.cyl(0.56, 1.15, (0, 0.02, 0.82), mat="cloth_purple", segs=10, r2=0.32)       # manto
    mb.cyl(0.58, 0.14, (0, 0.02, 0.28), mat="cloth_purple_d", segs=10, r2=0.56)
    mb.box((0.70, 0.44, 0.12), (0, 0, 0.92), mat="leather", bevel=0.02)             # cinto largo
    # frascos brilhantes pendurados no cinto
    for x, mat_g in ((-0.26, "glow_green"), (0.0, "glow_cyan"), (0.26, "glow_magenta")):
        mb.cyl(0.065, 0.18, (x, -0.25, 0.88), mat=mat_g, segs=7)
        mb.cyl(0.035, 0.06, (x, -0.25, 0.99), mat="brass", segs=6)

    # MOCHILA ALQUÍMICA BRILHANTE (marca registrada na silhueta)
    mb.box((0.72, 0.34, 0.78), (0, 0.38, 1.24), mat="iron", bevel=0.04)             # armação
    # dois grandes cilindros de líquido tóxico brilhante (verde e ciano)
    for sx, mat_g in ((-0.21, "glow_green"), (0.21, "glow_cyan")):
        mb.cyl(0.17, 0.82, (sx, 0.46, 1.35), mat=mat_g, segs=10)
        mb.cyl(0.19, 0.08, (sx, 0.46, 1.78), mat="brass", segs=10)                  # tampa superior
        mb.cyl(0.19, 0.08, (sx, 0.46, 0.92), mat="brass", segs=10)                  # base
        mb.torus(0.185, 0.025, (sx, 0.46, 1.35), mat="iron", segs=10, tube=4)       # cinta
    # serpentina/tubos saindo do topo dos tanques
    mb.torus(0.21, 0.035, (0, 0.46, 1.86), rot=(90, 0, 0), mat="copper", segs=8, tube=4, arc=180)
    mb.sphere(0.14, (0, 0.46, 2.04), mat="glow_green", segs=8, rings=5)             # bulbo central no topo
    mb.build("body", parent=R, pivot=(0, 0, 0.85))

    # cabeça: óculos alquímicos brilhantes + chapéu cônico enorme torto
    mb = MB(mats)
    mb.sphere(0.24, (0, -0.05, 1.56), mat="skin_goblin", segs=10, rings=7)
    for sx in (1, -1):
        mb.cone(0.08, 0.34, (0.32 * sx, -0.02, 1.56), rot=(0, -78 * sx, 0), mat="skin_goblin", segs=5)
        # lentes grandes dos óculos (emissão ciano)
        mb.cyl(0.085, 0.07, (0.10 * sx, -0.25, 1.59), rot=(90, 0, 0), mat="brass", segs=8)
        mb.cyl(0.065, 0.03, (0.10 * sx, -0.28, 1.59), rot=(90, 0, 0), mat="glow_cyan", segs=8)
    # máscara/lenço no queixo
    mb.box((0.26, 0.14, 0.14), (0, -0.22, 1.44), mat="cloth_purple_d", bevel=0.02)
    # chapéu pontudo imenso
    mb.cyl(0.56, 0.05, (0, -0.03, 1.76), rot=(6, -6, 0), mat="cloth_purple_d", segs=12)
    mb.cone(0.32, 0.68, (0.04, 0.02, 2.10), rot=(-12, 14, 0), mat="cloth_purple", segs=10)
    mb.cone(0.15, 0.45, (0.20, 0.14, 2.48), rot=(-32, 36, 0), mat="cloth_purple_d", segs=8)  # ponta dobrada
    mb.cyl(0.33, 0.08, (0, -0.02, 1.82), rot=(6, -6, 0), mat="brass", segs=10)
    mb.build("head", parent=R, pivot=(0, -0.04, 1.40))

    # braços: esquerda segura frasco brilhante gigante, direita segura cajado-seringa
    mb = MB(mats)
    mb.box((0.16, 0.18, 0.56), (0.42, -0.10, 1.12), rot=(25, 0, 12), mat="cloth_purple", bevel=0.03)
    mb.sphere(0.18, (0.46, -0.34, 0.90), mat="glow_green", segs=9, rings=6)         # frasco explosivo
    mb.cyl(0.06, 0.10, (0.46, -0.34, 1.10), mat="brass", segs=6)
    mb.build("arm_L", parent=R, pivot=(0.38, 0, 1.32))

    mb = MB(mats)
    mb.box((0.16, 0.18, 0.56), (-0.42, -0.08, 1.12), rot=(18, 0, -12), mat="cloth_purple", bevel=0.03)
    # cajado alquímico com orbe ciano brilhante no topo
    mb.cyl(0.04, 1.85, (-0.50, -0.26, 1.02), rot=(8, 0, 0), mat="copper", segs=6)
    mb.torus(0.19, 0.03, (-0.50, -0.39, 1.98), rot=(90, 0, 0), mat="brass", segs=10, tube=4)
    mb.sphere(0.14, (-0.50, -0.39, 1.98), mat="glow_cyan", segs=8, rings=6)
    mb.build("arm_R", parent=R, pivot=(-0.38, 0, 1.32))

    empty("backpack_light", (0, 0.65, 1.40), parent=R)
    return R


# ============================================================ CHEFE 3: REI DO LODO (ENGENHOCA A VAPOR)
def build_boss_king(mats):
    R = root("boss_king")

    # 1. CHASSIS / ENGENHOCA A VAPOR (base robusta com rodas dentadas / esteiras de ferro e fornalha)
    mb = MB(mats, seed=31)
    # base do casco blindado
    mb.box((2.2, 2.4, 0.72), (0, 0.0, 0.72), mat="iron", bevel=0.08)
    mb.box((2.35, 2.1, 0.24), (0, 0.0, 1.12), mat="rust", bevel=0.04)
    # rodas/esteiras laterais (4 rodas dentadas enormes)
    for sx in (-1.22, 1.22):
        mb.box((0.28, 2.55, 0.68), (sx, 0.0, 0.42), mat="dark", bevel=0.06)          # esteira
        for sy in (-0.82, 0.0, 0.82):
            mb.gear(0.36, 0.14, (sx + 0.14 * (1 if sx > 0 else -1), sy, 0.42),
                    rot=(0, 90, 0), mat="brass" if sy == 0 else "rust", teeth=8)
    # para-choque aríete na frente
    mb.prism([(-1.05, 0), (1.05, 0), (0.8, 0.55), (-0.8, 0.55)], 0.32, (0, -1.32, 0.25), mat="rust_d")
    for x in (-0.65, 0.0, 0.65):
        mb.cone(0.11, 0.42, (x, -1.62, 0.48), rot=(90, 0, 0), mat="steel", segs=5)
    # caldeira a vapor frontal com grelha de fogo brilhante!
    mb.cyl(0.68, 1.35, (0, -0.35, 1.62), rot=(90, 0, 0), mat="copper", segs=12)
    mb.cyl(0.72, 0.14, (0, -0.96, 1.62), rot=(90, 0, 0), mat="iron", segs=12)
    mb.cyl(0.46, 0.08, (0, -1.04, 1.62), rot=(90, 0, 0), mat="glow_fire", segs=10)   # boca da fornalha
    for k in range(3):                                                                # barras da grelha
        mb.box((0.05, 0.05, 0.86), (-0.22 + k * 0.22, -1.09, 1.62), mat="iron")
    # tubos de pressão dourados/cobre e manômetro
    for sx in (-0.75, 0.75):
        mb.cyl(0.12, 1.1, (sx, -0.2, 1.55), rot=(20, 0, 0), mat="brass", segs=8)
    # manchas de lodo escorrendo pela máquina
    for loc in ((-0.8, -1.1, 0.88), (0.75, -1.05, 0.95), (0.0, 1.18, 0.85), (-1.1, 0.5, 1.15)):
        mb.ico(0.32, loc, mat="slime", sub=1, scale=(1.1, 0.8, 1.3), jitter=0.05)
    mb.build("chassis", parent=R)

    # 2. CHAMINÉS A VAPOR NAS COSTAS (silhueta dramática, >3.3 m de altura)
    mb = MB(mats)
    mb.cyl(0.55, 1.3, (0, 0.88, 1.72), mat="rust", segs=10)                          # tanque traseiro
    for sx, h in ((-0.52, 1.95), (0.52, 1.95), (0.0, 1.55)):
        mb.cyl(0.16, h, (sx, 0.92, 1.95 + h * 0.42), rot=(-8, 0, 0), mat="iron", segs=8, r2=0.20)
        mb.cyl(0.24, 0.14, (sx, 1.02, 1.95 + h * 0.88), rot=(-8, 0, 0), mat="brass", segs=8)
        mb.cyl(0.15, 0.04, (sx, 1.03, 1.95 + h * 0.93), rot=(-8, 0, 0), mat="glow_green", segs=8)
    mb.build("smokestacks", parent=R, pivot=(0, 0.9, 1.6))

    # 3. CORPO DO REI DO LODO (no cockpit superior, massa viscosa + manto real)
    mb = MB(mats)
    # borda do cockpit/trono
    mb.cyl(0.76, 0.36, (0, 0.10, 2.02), mat="brass", segs=10)
    # torso rechonchudo de lodo e pele goblin escura
    mb.sphere(0.62, (0, 0.08, 2.38), mat="slime", segs=11, rings=7, scale=(1.15, 1.0, 0.95))
    mb.box((0.92, 0.20, 0.85), (0, 0.55, 2.42), mat="cloth_red", bevel=0.05)         # capa real
    mb.cyl(0.55, 0.16, (0, 0.08, 2.75), mat="cloth_red", segs=10)                    # gola real
    mb.build("body", parent=R, pivot=(0, 0.08, 2.05))

    # 4. CABEÇA + COROA DOURADA COM GEMA BRILHANTE
    mb = MB(mats)
    mb.sphere(0.36, (0, 0.02, 3.02), mat="skin_goblin_d", segs=10, rings=7, scale=(1.1, 1.0, 0.9))
    for sx in (1, -1):
        mb.cone(0.10, 0.42, (0.48 * sx, 0.02, 3.06), rot=(0, -78 * sx, 0), mat="skin_goblin_d", segs=5)
        mb.sphere(0.065, (0.14 * sx, -0.32, 3.07), mat="glow_green", segs=6, rings=4)  # olhos brilhantes
    # mandíbula larga
    mb.box((0.40, 0.24, 0.14), (0, -0.22, 2.86), mat="slime_d", bevel=0.03)
    # coroa dourada bem visível
    mb.cyl(0.30, 0.16, (0, 0.02, 3.34), mat="gold", segs=10)
    for k in range(6):
        a = k * (2 * math.pi / 6)
        mb.cone(0.07, 0.26, (0.27 * math.cos(a), 0.02 + 0.27 * math.sin(a), 3.52), mat="gold", segs=4)
    mb.sphere(0.08, (0, -0.28, 3.42), mat="glow_cyan", segs=6, rings=4)              # gema frontal
    mb.build("head", parent=R, pivot=(0, 0.02, 2.82))

    # 5. BRAÇOS MECÂNICOS DA ENGENHOCA (canhão de lodo na esquerda, garra/clava a vapor na direita)
    # braço esquerdo: canhão de lodo pressurizado
    mb = MB(mats)
    mb.sphere(0.32, (1.12, -0.10, 1.98), mat="brass", segs=8, rings=5)
    mb.cyl(0.24, 1.25, (1.28, -0.78, 1.92), rot=(90, 0, 0), mat="iron", segs=9)
    mb.cyl(0.29, 0.14, (1.28, -1.38, 1.92), rot=(90, 0, 0), mat="brass", segs=9)
    mb.cyl(0.18, 0.06, (1.28, -1.44, 1.92), rot=(90, 0, 0), mat="glow_green", segs=9)
    mb.build("arm_L", parent=R, pivot=(1.05, -0.10, 1.98))

    # braço direito: pistão + clava esmagadora de ferro
    mb = MB(mats)
    mb.sphere(0.32, (-1.12, -0.10, 1.98), mat="brass", segs=8, rings=5)
    mb.box((0.30, 0.95, 0.30), (-1.28, -0.62, 1.90), mat="rust", bevel=0.04)
    mb.cyl(0.34, 0.72, (-1.28, -1.25, 1.88), mat="iron", segs=8)                     # cabeça da clava
    for k in range(6):
        a = k * (2 * math.pi / 6)
        mb.cone(0.08, 0.24, (-1.28 + 0.38 * math.cos(a), -1.25 + 0.38 * math.sin(a), 1.88),
                rot=(0, 90, math.degrees(a)), mat="steel", segs=4)
    mb.build("arm_R", parent=R, pivot=(-1.05, -0.10, 1.98))

    empty("furnace_light", (0, -1.2, 1.62), parent=R)
    empty("cannon_muzzle", (1.28, -1.5, 1.92), parent=R)
    return R


MODELS = [
    ("goblin_grunt", "character", build_goblin_grunt),
    ("boss_scrap", "boss", build_boss_scrap),
    ("boss_alchemist", "boss", build_boss_alchemist),
    ("boss_king", "boss", build_boss_king),
]

if __name__ == "__main__":
    main_single(MODELS)
