"""
build_buildings.py — Prédios da Ilha Central, cada um em 2 estados:
  *_ruin.glb     (abandonado, sem luz, musgo, peças caídas)
  *_rebuilt.glb  (reconstruído, com luzes emissivas)
forge, shipyard, lighthouse, npc_house.

Pegada ~6x6 m, chão em z 0, frente = -Y (Blender) -> +Z (Three.js).
Partes com nome útil no código:
  lighthouse_rebuilt: "lamp" (vidro emissivo do farol, para pulsar/girar) + empty "beacon_light"
  forge_rebuilt     : empty "fire_light"
  npc_house_rebuilt : empty "porch_light"
  shipyard_rebuilt  : "crane_hook" (gancho que pode balançar)
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_common import MB, root, empty, main_single  # noqa: E402


# ============================================================ FORJA
def _forge_common(mb, ruin):
    # plataforma de pedra
    if ruin:
        mb.box((3.0, 5.0, 0.3), (-1.55, 0, 0.15), rot=(0, 1.5, 0), mat="stone_d", bevel=0.04)
        mb.box((3.0, 5.0, 0.3), (1.6, 0.05, 0.12), rot=(1.2, -2.0, 0), mat="stone", bevel=0.04)
    else:
        mb.box((6.2, 5.0, 0.3), (0, 0, 0.15), mat="stone", bevel=0.05)
        for i in range(6):                                             # borda de blocos
            mb.box((1.0, 0.3, 0.12), (-2.6 + i * 1.04, -2.45, 0.36), mat="stone_light", bevel=0.02)


def build_forge_rebuilt(mats):
    R = root("forge_rebuilt")
    mb = MB(mats, seed=3)
    _forge_common(mb, ruin=False)
    # fornalha de tijolo
    mb.box((2.2, 2.0, 1.7), (1.4, 1.2, 1.15), mat="brick", bevel=0.06)
    mb.box((2.4, 2.2, 0.2), (1.4, 1.2, 2.05), mat="stone_d", bevel=0.03)
    mb.box((1.0, 0.1, 0.7), (1.4, 0.18, 0.95), mat="dark")                        # boca
    mb.box((0.85, 0.06, 0.55), (1.4, 0.15, 0.92), mat="glow_fire")                # fogo
    mb.prism([(-0.6, 0), (0.6, 0), (0.45, 0.25), (-0.45, 0.25)], 0.12, (1.4, 0.14, 1.32), mat="stone_d")
    # chaminé
    mb.cyl(0.42, 3.4, (1.6, 1.5, 3.8), mat="brick", segs=8, r2=0.35)
    mb.cyl(0.48, 0.25, (1.6, 1.5, 5.5), mat="iron", segs=8)
    mb.cone(0.55, 0.35, (1.6, 1.5, 5.85), mat="iron", segs=8)
    mb.cyl(0.36, 0.02, (1.6, 1.5, 5.4), mat="glow_ember", segs=8)
    # fole
    mb.prism([(0, 0), (0.9, 0.12), (0.9, 0.42), (0, 0.54)], 0.5, (2.65, 0.6, 0.4), rot=(0, 0, 90), mat="leather")
    mb.box((0.1, 0.1, 0.5), (2.65, 0.2, 0.62), mat="wood_dark")
    # bigorna sobre tronco
    mb.cyl(0.35, 0.6, (-0.8, -0.4, 0.6), mat="wood_dark", segs=8)
    mb.prism([(-0.45, 0), (0.35, 0), (0.45, 0.12), (0.7, 0.2), (0.35, 0.3), (-0.45, 0.3)], 0.28,
             (-0.8, -0.4, 0.9), mat="iron")
    mb.box((0.3, 0.2, 0.18), (-0.85, -0.4, 0.88), mat="iron")
    # martelo e tenaz
    mb.cyl(0.02, 0.4, (-0.6, -0.5, 1.25), rot=(0, 80, 20), mat="wood")
    mb.box((0.14, 0.08, 0.08), (-0.42, -0.45, 1.27), mat="steel")
    # barril de água
    mb.cyl(0.38, 0.8, (-2.4, 1.6, 0.7), mat="wood", segs=10)
    for z in (0.45, 0.95):
        mb.cyl(0.395, 0.05, (-2.4, 1.6, z), mat="iron", segs=10)
    mb.cyl(0.33, 0.02, (-2.4, 1.6, 1.08), mat="glass_dim", segs=10)
    # pilha de carvão com brasas
    mb.ico(0.55, (0.1, 1.8, 0.35), mat="dark", sub=1, scale=(1.2, 0.9, 0.55), jitter=0.06)
    mb.box((0.08, 0.08, 0.06), (0.25, 1.5, 0.56), mat="glow_ember")
    mb.box((0.06, 0.06, 0.05), (-0.1, 1.7, 0.6), mat="glow_ember")
    # abrigo de madeira (4 postes + telhado inclinado)
    for x, y in ((-2.8, -2.2), (-2.8, 2.2), (0.2, -2.2), (0.2, 2.2)):
        mb.box((0.18, 0.18, 2.8), (x, y, 1.7), mat="wood_dark", bevel=0.02)
    mb.box((3.4, 0.16, 0.16), (-1.3, -2.2, 3.05), mat="wood_dark")
    mb.box((3.4, 0.16, 0.16), (-1.3, 2.2, 3.05), mat="wood_dark")
    for k in range(7):
        y = -2.4 + k * 0.8
        mb.box((3.8, 0.75, 0.08), (-1.3, y, 3.25 - 0.02 * (k % 2)), rot=(0, -12, 0), mat="roof_tile")
    # prateleira de ferramentas
    mb.box((1.4, 0.12, 0.08), (-1.3, 2.25, 1.6), mat="wood")
    for k in range(4):
        mb.box((0.06, 0.06, 0.5), (-1.8 + k * 0.32, 2.2, 1.35), mat="steel" if k % 2 else "iron")
    # placa com engrenagem
    mb.box((0.9, 0.08, 0.6), (-2.8, -2.32, 2.2), mat="wood_light", bevel=0.02)
    mb.gear(0.2, 0.05, (-2.8, -2.38, 2.2), rot=(90, 0, 0), mat="brass", teeth=8)
    mb.build("forge", parent=R)
    empty("fire_light", (1.4, -0.3, 1.0), parent=R)
    return R


def build_forge_ruin(mats):
    R = root("forge_ruin")
    mb = MB(mats, seed=4)
    _forge_common(mb, ruin=True)
    # fornalha destruída: base + blocos soltos
    mb.box((2.2, 2.0, 0.8), (1.4, 1.2, 0.7), mat="brick", bevel=0.05, jitter=0.04)
    for i, (x, y, z, r) in enumerate(((0.8, 0.6, 1.2, 15), (1.9, 1.6, 1.25, -20), (2.0, 0.8, 1.2, 40),
                                       (0.2, 1.4, 0.4, 70), (2.9, -0.2, 0.2, 10), (-0.5, 2.3, 0.15, 33))):
        mb.box((0.5, 0.3, 0.25), (x, y, z), rot=(r * 0.3, r * 0.2, r), mat="brick", bevel=0.02)
    mb.box((1.0, 0.1, 0.5), (1.4, 0.18, 0.75), mat="dark")
    # chaminé quebrada e pedaço caído
    mb.cyl(0.42, 1.6, (1.6, 1.5, 1.9), mat="brick", segs=8, r2=0.4, jitter=0.03)
    mb.cyl(0.38, 1.8, (-0.7, 2.6, 0.45), rot=(90, 0, 70), mat="brick", segs=8)
    # bigorna tombada
    mb.prism([(-0.45, 0), (0.35, 0), (0.45, 0.12), (0.7, 0.2), (0.35, 0.3), (-0.45, 0.3)], 0.28,
             (-1.0, -0.6, 0.45), rot=(0, 95, 20), mat="rust")
    mb.cyl(0.35, 0.6, (-1.9, -1.2, 0.35), rot=(90, 0, 30), mat="wood_rot", segs=8)
    # abrigo desabado
    mb.box((0.18, 0.18, 2.8), (-2.8, -2.2, 1.7), rot=(0, 8, 0), mat="wood_rot")
    mb.box((0.18, 0.18, 2.6), (-2.2, 1.6, 0.35), rot=(0, 90, 25), mat="wood_rot")
    mb.box((0.18, 0.18, 2.4), (0.3, -1.6, 0.4), rot=(80, 0, 10), mat="wood_rot")
    for k in range(4):
        mb.box((1.8, 0.7, 0.07), (-1.6 + k * 0.4, -1.0 + k * 0.9, 0.5 + 0.25 * k),
               rot=(5 * k, 25 - 8 * k, 20 * k), mat="roof_tile")
    # musgo e barril quebrado
    for x, y in ((-2.5, 0.5), (2.4, -1.6), (0.5, 2.2)):
        mb.ico(0.45, (x, y, 0.3), mat="moss", sub=1, scale=(1.3, 1.1, 0.35), jitter=0.06)
    mb.cyl(0.38, 0.45, (-2.4, 1.6, 0.42), mat="wood_rot", segs=10, jitter=0.03)
    mb.build("forge", parent=R)
    return R


# ============================================================ ESTALEIRO
def _shipyard_ramp(mb, ruin):
    # rampa de tábuas descendo para a água em -Y (inclinação de ~10°)
    n = 14
    for k in range(n):
        y = 2.6 - k * 0.48
        z = 0.35 - k * 0.1
        if ruin and k in (3, 4, 8, 11, 12):
            continue
        rot = (8, (k * 13 % 7 - 3) * (3 if ruin else 0.5), 0)
        mb.box((3.2, 0.42, 0.08), (0 + (0.3 if ruin and k % 3 == 0 else 0), y, z), rot=rot,
               mat="wood_rot" if ruin else ("wood" if k % 2 else "wood_light"))
    for sx in (-1.4, 1.4):                                             # vigas laterais
        mb.box((0.2, 6.8, 0.2), (sx, -0.6, -0.15), rot=(8.5, 0 if not ruin else 4, 0),
               mat="wood_rot" if ruin else "wood_dark")
    for y in (2.4, 0.4, -1.6, -3.4):                                   # estacas
        for sx in (-1.4, 1.4):
            mb.cyl(0.12, 2.2, (sx, y, -0.6), mat="wood_dark", segs=6)


def build_shipyard_rebuilt(mats):
    R = root("shipyard_rebuilt")
    mb = MB(mats, seed=5)
    _shipyard_ramp(mb, ruin=False)
    # esqueleto de barco em construção na rampa
    mb.box((0.18, 3.4, 0.18), (0, 0.2, 0.55), rot=(8, 0, 0), mat="wood_light")         # quilha
    for k in range(5):
        y = 1.4 - k * 0.6
        z = 0.65 - k * 0.085
        w = 1.0 + 0.25 * math.sin(math.pi * (k + 0.5) / 5)
        mb.torus(w, 0.06, (0, y, z + w * 0.55), rot=(90, 0, 0), mat="wood_light", segs=8, tube=4, arc=180,
                 scale=(1, 0.75, 1))
    # guindaste em A
    for sx in (-2.4, 2.4):
        mb.box((0.22, 0.22, 4.2), (sx, 0.6, 2.1), rot=(0, 6 * (-1 if sx > 0 else 1), 0), mat="wood_dark", bevel=0.02)
    mb.box((5.2, 0.24, 0.24), (0, 0.6, 4.2), mat="wood_dark", bevel=0.02)
    mb.cyl(0.18, 0.4, (0.6, 0.6, 4.0), rot=(0, 90, 0), mat="iron", segs=8)              # roldana
    mb.cyl(0.015, 1.5, (0.6, 0.6, 3.15), mat="rope", segs=4)
    # bancada + pilhas de tábuas
    mb.box((1.8, 0.8, 0.1), (-3.2, 2.0, 0.95), mat="wood_light", bevel=0.02)
    for x in (-3.9, -2.5):
        for y in (1.7, 2.3):
            mb.box((0.1, 0.1, 0.9), (x, y, 0.45), mat="wood_dark")
    mb.box((0.25, 0.1, 0.12), (-3.0, 2.0, 1.06), mat="steel")                          # plaina
    for k in range(5):
        mb.box((2.6, 0.3, 0.08), (3.3, 2.0, 0.08 + k * 0.09), rot=(0, 0, (k % 2) * 4), mat="wood_light")
    # cavalete
    mb.box((1.4, 0.12, 0.12), (3.2, -0.2, 0.75), mat="wood")
    for dx in (-0.55, 0.55):
        mb.box((0.08, 0.5, 0.8), (3.2 + dx, -0.2, 0.38), mat="wood_dark")
    # poste com lanterna
    mb.box((0.15, 0.15, 2.6), (-2.6, -0.8, 1.3), mat="wood_dark")
    mb.box((0.5, 0.1, 0.1), (-2.4, -0.8, 2.55), mat="wood_dark")
    mb.cyl(0.1, 0.18, (-2.2, -0.8, 2.3), mat="glow_amber", segs=8)
    mb.cone(0.13, 0.1, (-2.2, -0.8, 2.44), mat="iron", segs=8)
    # placa com âncora
    mb.box((1.0, 0.08, 0.5), (-2.4, 2.9, 1.8), mat="wood_paint", bevel=0.02)
    mb.torus(0.14, 0.03, (-2.4, 2.84, 1.75), rot=(90, 0, 0), mat="iron", segs=8, tube=4, arc=180)
    mb.box((0.04, 0.03, 0.3), (-2.4, 2.84, 1.82), mat="iron")
    mb.build("shipyard", parent=R)
    # gancho separado
    mb = MB(mats)
    mb.torus(0.12, 0.03, (0.6, 0.6, 2.3), rot=(90, 0, 0), mat="steel", segs=8, tube=4, arc=240)
    mb.cyl(0.04, 0.12, (0.6, 0.6, 2.47), mat="iron", segs=6)
    mb.build("crane_hook", parent=R, pivot=(0.6, 0.6, 3.9))
    empty("work_light", (-2.2, -0.8, 2.25), parent=R)
    return R


def build_shipyard_ruin(mats):
    R = root("shipyard_ruin")
    mb = MB(mats, seed=6)
    _shipyard_ramp(mb, ruin=True)
    # costelas apodrecidas (poucas, tortas)
    mb.box((0.18, 2.6, 0.18), (0.2, 0.5, 0.5), rot=(8, 0, 6), mat="wood_rot")
    for k, y in enumerate((1.3, 0.1, -0.5)):
        mb.torus(1.1, 0.06, (0.1 * k, y, 0.95), rot=(90, 10 * k, 5), mat="wood_rot", segs=6, tube=4, arc=110,
                 scale=(1, 0.75, 1))
    # guindaste caído
    mb.box((0.22, 0.22, 4.2), (-2.4, 0.6, 2.0), rot=(0, -14, 0), mat="wood_rot")
    mb.box((5.2, 0.24, 0.24), (0.4, 1.8, 0.3), rot=(0, 4, 18), mat="wood_rot")
    mb.box((0.22, 0.22, 4.2), (2.7, -0.5, 0.25), rot=(90, 0, 40), mat="wood_rot")
    # bancada quebrada + sucata
    mb.box((1.8, 0.8, 0.1), (-3.2, 2.0, 0.45), rot=(0, 25, 5), mat="wood_rot")
    mb.box((0.1, 0.1, 0.9), (-3.9, 1.7, 0.45), mat="wood_rot")
    mb.cyl(0.35, 0.7, (3.0, 1.8, 0.35), rot=(90, 0, 20), mat="rust", segs=8)
    mb.box((0.9, 0.6, 0.05), (3.4, 0.6, 0.1), rot=(0, 8, 30), mat="rust_d")
    for x, y in ((-3.0, -0.5), (2.8, 2.6), (-1.2, 2.8)):
        mb.ico(0.5, (x, y, 0.2), mat="moss", sub=1, scale=(1.3, 1.0, 0.35), jitter=0.06)
    # juncos crescendo entre as tábuas
    for k in range(6):
        mb.cone(0.04, 1.2, (-0.8 + k * 0.35, -1.2 + (k % 2) * 0.5, 0.4), rot=(k * 3 - 6, 4, 0),
                mat="moss_d", segs=4)
    mb.build("shipyard", parent=R)
    return R


# ============================================================ FAROL
def _lighthouse_base(mb):
    mb.cyl(2.3, 0.8, (0, 0, 0.4), mat="stone_d", segs=8, jitter=0.0)
    mb.cyl(2.0, 0.25, (0, 0, 0.92), mat="stone", segs=8)
    for k in range(3):                                                 # degraus
        mb.box((1.2, 0.4, 0.2), (0, -2.35 - k * 0.38, 0.7 - k * 0.22), mat="stone")


def build_lighthouse_rebuilt(mats):
    R = root("lighthouse_rebuilt")
    mb = MB(mats, seed=8)
    _lighthouse_base(mb)
    # torre cônica com faixas
    mb.cyl(1.6, 7.0, (0, 0, 4.55), mat="white_paint", segs=10, r2=1.1)
    for z0, z1 in ((2.0, 3.0), (4.4, 5.4), (6.8, 7.6)):
        zc = (z0 + z1) / 2
        rr = 1.6 - (zc - 1.05) / 7.0 * 0.5
        mb.cyl(rr + 0.03, z1 - z0, (0, 0, zc), mat="red_paint", segs=10, r2=rr - 0.04)
    # porta e janelas
    mb.box((0.8, 0.2, 1.3), (0, -1.55, 1.7), mat="wood_dark", bevel=0.03)
    mb.box((0.95, 0.22, 0.12), (0, -1.56, 2.4), mat="stone")
    for z, a in ((3.8, 0), (5.9, 180), (5.0, 90)):
        x = math.sin(math.radians(a)) * (1.6 - (z - 1.05) / 7 * 0.5)
        y = -math.cos(math.radians(a)) * (1.6 - (z - 1.05) / 7 * 0.5)
        mb.box((0.35, 0.12, 0.5), (x, y, z), rot=(0, 0, a), mat="glow_window")
    # varanda
    mb.cyl(1.75, 0.18, (0, 0, 8.1), mat="iron", segs=10)
    for k in range(10):
        a = 2 * math.pi * k / 10
        mb.box((0.05, 0.05, 0.6), (1.65 * math.cos(a), 1.65 * math.sin(a), 8.48), mat="iron")
    mb.torus(1.65, 0.03, (0, 0, 8.78), mat="iron", segs=10, tube=4)
    # sala da lâmpada: colunas + telhado
    for k in range(6):
        a = 2 * math.pi * k / 6
        mb.box((0.08, 0.08, 1.3), (0.95 * math.cos(a), 0.95 * math.sin(a), 8.85), mat="iron")
    mb.cyl(1.05, 0.12, (0, 0, 9.55), mat="iron", segs=10)
    mb.cone(1.25, 1.1, (0, 0, 10.15), mat="red_paint", segs=10)
    mb.sphere(0.16, (0, 0, 10.8), mat="brass", segs=8, rings=5)
    mb.cyl(0.02, 0.6, (0, 0, 11.1), mat="iron", segs=4)
    mb.build("tower", parent=R)
    # lâmpada (separada: o código pode pulsar/girar)
    mb = MB(mats)
    mb.cyl(0.85, 1.15, (0, 0, 8.85), mat="glass_dim", segs=10)
    mb.cyl(0.42, 0.75, (0, 0, 8.85), mat="glow_lamp", segs=8)
    mb.box((0.95, 0.12, 0.45), (0, -0.42, 8.85), mat="brass")                        # refletor
    mb.build("lamp", parent=R, pivot=(0, 0, 8.85))
    empty("beacon_light", (0, 0, 8.85), parent=R)
    return R


def build_lighthouse_ruin(mats):
    R = root("lighthouse_ruin")
    mb = MB(mats, seed=9)
    _lighthouse_base(mb)
    mb.cyl(1.6, 4.0, (0, 0, 3.05), mat="stone_light", segs=10, r2=1.31, jitter=0.03)
    mb.cyl(1.53, 1.0, (0, 0, 2.6), mat="stone_d", segs=10, r2=1.45)                  # faixa desbotada
    # topo irregular (blocos)
    for k in range(10):
        a = 2 * math.pi * k / 10
        h = [0.7, 0.3, 1.1, 0.0, 0.5, 0.9, 0.2, 0.0, 1.3, 0.4][k]
        if h <= 0:
            continue
        mb.box((0.75, 0.35, h), (1.2 * math.cos(a), 1.2 * math.sin(a), 5.05 + h / 2),
               rot=(0, 0, math.degrees(a) + 90), mat="stone_light", bevel=0.03)
    # porta tapada com tábuas
    mb.box((0.8, 0.15, 1.3), (0, -1.55, 1.7), mat="dark")
    for z, r in ((1.4, 20), (1.95, -15)):
        mb.box((1.1, 0.06, 0.16), (0, -1.66, z), rot=(0, r, 0), mat="wood_rot")
    # blocos caídos ao redor
    for x, y, r in ((2.6, 1.0, 20), (-2.4, 1.9, 50), (1.5, -2.8, 75), (-3.1, -0.7, 10), (2.9, -1.4, 33)):
        mb.box((0.75, 0.45, 0.4), (x, y, 0.2), rot=(r * 0.4, r * 0.2, r), mat="stone_light", bevel=0.03)
    mb.cyl(1.0, 0.12, (2.8, 2.4, 0.15), rot=(12, 5, 0), mat="rust", segs=10)          # telhado caído
    # trepadeiras / musgo subindo
    for k in range(7):
        a = math.radians(200 + k * 12)
        z = 1.2 + k * 0.5
        r = 1.6 - (z - 1.05) / 8 * 0.6 + 0.04
        mb.box((0.35, 0.08, 0.6), (r * math.cos(a), r * math.sin(a), z),
               rot=(0, 15 * (k % 2), math.degrees(a) + 90), mat="moss")
    mb.ico(0.6, (-1.9, -1.2, 0.95), mat="moss", sub=1, scale=(1.2, 1.0, 0.4), jitter=0.06)
    mb.build("tower", parent=R)
    return R


# ============================================================ CASA DOS NPCs
def _stilts(mb, ruin):
    for k, (x, y) in enumerate(((-2.0, -1.6), (2.0, -1.6), (-2.0, 1.6), (2.0, 1.6), (0, -1.6), (0, 1.6))):
        tilt = ((k * 7) % 5 - 2) * 4 if ruin else 0
        mb.cyl(0.13, 1.1, (x, y, 0.5), rot=(tilt, tilt * 0.5, 0), mat="wood_rot" if ruin else "wood_dark", segs=6)


def build_npc_house_rebuilt(mats):
    R = root("npc_house_rebuilt")
    mb = MB(mats, seed=10)
    _stilts(mb, ruin=False)
    mb.box((4.6, 3.8, 0.16), (0, 0, 1.05), mat="wood", bevel=0.02)                    # piso
    mb.box((4.6, 1.2, 0.12), (0, -2.45, 1.03), mat="wood_light")                     # varanda
    for k in range(3):                                                                 # escada
        mb.box((1.0, 0.35, 0.08), (1.6, -3.2 - k * 0.32, 0.8 - k * 0.3), mat="wood_light")
    # paredes de tábuas (cores alternadas)
    mb.box((4.2, 3.4, 2.3), (0, 0.1, 2.28), mat="wood_paint", bevel=0.04)
    for k in range(5):
        mb.box((4.25, 3.45, 0.06), (0, 0.1, 1.4 + k * 0.45), mat="wood_dark")
    for x in (-2.1, 2.1):                                                              # quinas
        for y in (-1.6, 1.8):
            mb.box((0.18, 0.18, 2.4), (x, y, 2.3), mat="wood_dark")
    # porta + janelas iluminadas
    mb.box((0.85, 0.1, 1.6), (-0.6, -1.62, 2.0), mat="wood_dark", bevel=0.02)
    mb.sphere(0.05, (-0.3, -1.7, 2.0), mat="brass", segs=6, rings=4)
    for x in (0.9,):
        mb.box((0.8, 0.08, 0.7), (x, -1.63, 2.45), mat="glow_window")
        mb.box((0.95, 0.12, 0.08), (x, -1.66, 2.05), mat="wood_dark")
        mb.box((0.06, 0.1, 0.7), (x, -1.68, 2.45), mat="wood_dark")
    for y in (-0.5, 0.9):
        mb.box((0.08, 0.7, 0.65), (2.13, y, 2.45), mat="glow_window")
        mb.box((0.08, 0.7, 0.65), (-2.13, y, 2.45), mat="glow_window")
    # telhado de duas águas com beiral
    for sx in (1, -1):
        mb.box((2.65, 4.6, 0.12), (1.15 * sx, 0.0, 4.05), rot=(0, 32 * sx, 0), mat="roof_tile", bevel=0.02)
    mb.box((0.2, 4.7, 0.2), (0, 0.0, 4.78), mat="wood_dark")
    mb.prism([(-2.1, 0), (2.1, 0), (0, 1.35)], 0.1, (0, -1.6, 3.43), mat="wood_light")
    mb.prism([(-2.1, 0), (2.1, 0), (0, 1.35)], 0.1, (0, 1.8, 3.43), mat="wood_light")
    mb.cyl(0.12, 0.05, (0, -1.67, 4.0), rot=(90, 0, 0), mat="glow_window", segs=8)  # janelinha redonda
    # chaminé de lata
    mb.cyl(0.2, 1.4, (1.3, 0.9, 4.6), mat="rust", segs=8)
    mb.cone(0.3, 0.25, (1.3, 0.9, 5.4), mat="iron", segs=8)
    # postes e guarda-corpo da varanda
    for x in (-2.2, -0.8, 0.8, 2.2):
        mb.box((0.12, 0.12, 1.1), (x, -2.95, 1.6), mat="wood_dark")
    mb.box((4.5, 0.08, 0.08), (0, -2.95, 2.1), mat="wood_dark")
    # lanterna da varanda + vasos de cogumelo
    mb.box((0.06, 0.4, 0.06), (-1.6, -1.85, 3.0), mat="iron")
    mb.cyl(0.1, 0.18, (-1.6, -2.05, 2.78), mat="glow_amber", segs=8)
    mb.cone(0.13, 0.1, (-1.6, -2.05, 2.92), mat="iron", segs=8)
    for x in (-1.9, 0.2):
        mb.cyl(0.16, 0.22, (x, -2.6, 1.2), mat="brick", segs=8, r2=0.2)
        mb.sphere(0.12, (x, -2.6, 1.4), mat="glow_cyan", segs=6, rings=4, scale=(1, 1, 0.5))
    # placa
    mb.box((0.9, 0.06, 0.4), (0.3, -1.68, 3.1), mat="wood_light", bevel=0.02)
    mb.build("house", parent=R)
    empty("porch_light", (-1.6, -2.05, 2.75), parent=R)
    return R


def build_npc_house_ruin(mats):
    R = root("npc_house_ruin")
    mb = MB(mats, seed=12)
    _stilts(mb, ruin=True)
    mb.box((4.6, 3.8, 0.16), (0, 0, 1.0), rot=(2, -3, 0), mat="wood_rot")
    # paredes em painéis, com buracos
    panels = [((-1.4, -1.6), (1.3, 0.12, 2.2), 0, 0),
              ((1.4, -1.6), (1.3, 0.12, 1.4), 0, 6),
              ((-2.1, 0.1), (0.12, 3.3, 2.0), 0, -4),
              ((0.0, 1.8), (4.2, 0.12, 1.7), 0, 3),
              ((2.1, 0.8), (0.12, 1.8, 1.1), 0, 15)]
    for (x, y), size, rz, ry in panels:
        mb.box(size, (x, y, 1.1 + size[2] / 2), rot=(0, ry, rz), mat="wood_rot", bevel=0.02)
    mb.box((1.2, 0.1, 0.8), (1.8, -2.6, 0.95), rot=(70, 0, 20), mat="wood_paint")    # parede caída
    # telhado meio desabado
    mb.box((2.65, 4.6, 0.12), (-1.15, 0.0, 3.8), rot=(0, -32, 4), mat="roof_tile")
    mb.box((2.65, 3.0, 0.12), (1.2, 0.8, 2.3), rot=(10, 55, 0), mat="roof_tile")
    mb.box((0.2, 4.7, 0.2), (-0.1, 0.0, 4.45), rot=(0, 0, 8), mat="wood_rot")
    # tábuas soltas e musgo
    for k in range(5):
        mb.box((1.6, 0.25, 0.06), (-2.6 + k * 1.1, -2.9 + (k % 2) * 0.4, 0.05 + k * 0.01), rot=(0, 0, k * 35),
               mat="wood_rot")
    for x, y, z in ((-1.5, 1.2, 1.15), (1.6, -0.6, 1.15), (0.3, 1.9, 2.9)):
        mb.ico(0.45, (x, y, z), mat="moss", sub=1, scale=(1.2, 1.0, 0.4), jitter=0.05)
    mb.cyl(0.2, 0.7, (2.6, 1.6, 0.25), rot=(90, 0, 40), mat="rust", segs=8)            # chaminé caída
    mb.build("house", parent=R)
    return R


MODELS = [
    ("forge_ruin", "building", build_forge_ruin),
    ("forge_rebuilt", "building", build_forge_rebuilt),
    ("shipyard_ruin", "building", build_shipyard_ruin),
    ("shipyard_rebuilt", "building", build_shipyard_rebuilt),
    ("lighthouse_ruin", "building", build_lighthouse_ruin),
    ("lighthouse_rebuilt", "building", build_lighthouse_rebuilt),
    ("npc_house_ruin", "building", build_npc_house_ruin),
    ("npc_house_rebuilt", "building", build_npc_house_rebuilt),
]

if __name__ == "__main__":
    main_single(MODELS)
