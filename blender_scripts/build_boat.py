"""
build_boat.py — Jangada base + peças de upgrade do barco de sucata.

Todas as peças compartilham a MESMA origem/escala do boat_base:
no Three.js basta fazer  boatBase.add(armor)  (posição 0,0,0) para encaixar.
Linha d'água = z 0. Convés ~ z 0.36. Frente = -Y (Blender) -> +Z (Three.js).

Partes nomeadas:
  boat_base  : hull, oar (remo, pivô no apoio)
  boat_lamp  : lamp (malha), lamp_light (empty p/ SpotLight, aponta para a frente)
  boat_engine: engine, propeller (pivô no cubo da hélice — girar em Y local do Three), exhaust_point (empty p/ fumaça)
  boat_armor : armor
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_common import MB, root, empty, main_single  # noqa: E402

DECK = 0.36


def build_boat_base(mats):
    R = root("boat_base")
    mb = MB(mats, seed=7)
    # 7 toras de comprimentos levemente diferentes
    xs = [-0.96, -0.64, -0.32, 0.0, 0.32, 0.64, 0.96]
    lens = [3.3, 3.55, 3.7, 3.8, 3.7, 3.5, 3.35]
    for i, (x, L) in enumerate(zip(xs, lens)):
        mat = "wood" if i % 2 == 0 else "wood_light"
        mb.cyl(0.165, L, (x, 0.05, 0.14), rot=(90, 0, 0), mat=mat, segs=7, jitter=0.012)
        # pontas das toras (cortes mais claros)
        mb.cyl(0.13, 0.02, (x, 0.05 - L / 2, 0.14), rot=(90, 0, 0), mat="wood_light", segs=7)
    # travessas
    for y in (-1.3, -0.1, 1.2):
        mb.box((2.3, 0.18, 0.09), (0, y, 0.33), mat="wood_dark", bevel=0.015)
        for x in (-0.96, 0.0, 0.96):                                   # amarrações de corda
            mb.box((0.2, 0.22, 0.05), (x, y, 0.35), mat="rope")
    # convés de tábuas na metade traseira
    for k in range(6):
        y = 0.25 + k * 0.26
        mb.box((1.9, 0.22, 0.04), (0, y, 0.395), rot=(0, (k % 3 - 1) * 1.2, 0), mat="wood_rot")
    # remendos de chapa (é uma jangada de sucateiro)
    mb.box((0.5, 0.6, 0.02), (-0.5, -0.8, 0.31), rot=(0, 0, 8), mat="rust")
    mb.box((0.4, 0.45, 0.02), (0.6, 0.6, 0.42), rot=(0, 0, -12), mat="rust_d")
    # caixote-banco e corda enrolada
    mb.box((0.55, 0.42, 0.36), (0, 1.05, 0.6), mat="wood_light", bevel=0.03)
    mb.box((0.57, 0.08, 0.06), (0, 1.05, 0.72), mat="wood_dark")
    mb.torus(0.17, 0.05, (-0.6, -0.55, 0.43), mat="rope", segs=10, tube=5)
    # poste de amarração na proa
    mb.cyl(0.07, 0.4, (0, -1.6, 0.5), mat="wood_dark", segs=6)
    mb.cyl(0.09, 0.05, (0, -1.6, 0.72), mat="wood_dark", segs=6)
    # forquilha do remo (lado direito)
    mb.box((0.06, 0.06, 0.25), (-1.05, 0.55, 0.45), mat="iron")
    mb.build("hull", parent=R)

    # remo (separado para animar)
    mb = MB(mats)
    pivot = (-1.05, 0.55, 0.58)
    mb.cyl(0.03, 2.1, (-1.05, 0.55, 0.58), rot=(0, 0, 0), mat="wood_light", segs=6)
    mb.box((0.03, 0.22, 0.5), (-1.05, 0.55, -0.35), mat="wood", bevel=0.01)
    oar = mb.build("oar", parent=R, pivot=pivot)
    oar.rotation_euler = (math.radians(-55), math.radians(0), 0)
    return R


def build_boat_armor(mats):
    R = root("boat_armor")
    mb = MB(mats, seed=11)
    # placas laterais sobrepostas
    for sx in (1, -1):
        for i, y in enumerate((-1.25, -0.6, 0.05, 0.7, 1.3)):
            mat = "rust" if (i + (sx > 0)) % 2 else "rust_d"
            tilt = ((i * 37) % 7 - 3) * 1.5
            mb.box((0.05, 0.72, 0.42), (1.22 * sx, y, 0.32), rot=(tilt, 0, 0), mat=mat, bevel=0.01)
            for rz in (0.48, 0.16):                                     # rebites
                mb.box((0.03, 0.04, 0.04), (1.25 * sx, y - 0.28, rz), mat="iron")
                mb.box((0.03, 0.04, 0.04), (1.25 * sx, y + 0.28, rz), mat="iron")
        # suportes ligando ao convés
        for y in (-1.0, 0.4):
            mb.box((0.25, 0.08, 0.06), (1.1 * sx, y, 0.42), mat="iron")
    # escudo/proa com aríete
    mb.prism([(-1.15, 0.0), (1.15, 0.0), (1.0, 0.62), (-1.0, 0.62)], 0.08,
             (0, -1.92, 0.05), mat="rust", )
    mb.prism([(-0.7, 0.0), (0.7, 0.0), (0.0, 0.55)], 0.06, (0, -1.97, 0.12), mat="yellow_paint")
    mb.prism([(-0.45, 0.0), (0.45, 0.0), (0.0, 0.35)], 0.07, (0, -1.98, 0.16), mat="dark")
    # aríete (cunha de aço + ponta)
    mb.box((0.5, 0.7, 0.3), (0, -2.25, 0.18), mat="iron", bevel=0.04)
    mb.cone(0.22, 0.6, (0, -2.85, 0.18), rot=(90, 0, 0), mat="steel", segs=6)
    for sx in (1, -1):
        mb.cone(0.07, 0.3, (0.32 * sx, -2.35, 0.36), rot=(70, 0, 25 * sx), mat="steel", segs=5)
    # para-choque de pneu na popa
    mb.torus(0.22, 0.08, (0, 1.95, 0.25), rot=(90, 0, 0), mat="tire", segs=10, tube=5)
    mb.build("armor", parent=R)
    return R


def build_boat_lamp(mats):
    R = root("boat_lamp")
    mb = MB(mats)
    px, py = 0.75, -1.35
    mb.box((0.3, 0.3, 0.06), (px, py, DECK + 0.03), mat="iron")                    # base
    mb.cyl(0.045, 1.5, (px, py, DECK + 0.78), mat="iron", segs=6)                   # poste
    mb.box((0.06, 0.5, 0.06), (px, py - 0.2, DECK + 1.5), mat="iron")               # braço
    # holofote apontando para a frente (-Y)
    hx, hy, hz = px, py - 0.42, DECK + 1.38
    mb.cyl(0.16, 0.3, (hx, hy, hz), rot=(90, 0, 0), mat="brass", segs=10)
    mb.cyl(0.19, 0.04, (hx, hy - 0.16, hz), rot=(90, 0, 0), mat="iron", segs=10)  # aro
    mb.cyl(0.14, 0.02, (hx, hy - 0.175, hz), rot=(90, 0, 0), mat="glow_lamp", segs=10)  # lente
    mb.cyl(0.03, 0.12, (hx, hy, hz + 0.18), mat="iron", segs=6)
    # lampião extra pendurado (brilho quente)
    mb.torus(0.035, 0.007, (px - 0.05, py + 0.1, DECK + 1.27), rot=(90, 0, 0), mat="iron", segs=6, tube=4)
    mb.cyl(0.06, 0.11, (px - 0.05, py + 0.1, DECK + 1.15), mat="glow_amber", segs=8)
    mb.cone(0.07, 0.06, (px - 0.05, py + 0.1, DECK + 1.23), mat="iron", segs=8)
    mb.cyl(0.065, 0.025, (px - 0.05, py + 0.1, DECK + 1.085), mat="iron", segs=8)
    # cabo até a bateria
    mb.box((0.25, 0.2, 0.18), (px + 0.1, py + 0.35, DECK + 0.09), mat="dark", bevel=0.02)
    mb.box((0.04, 0.04, 0.03), (px + 0.05, py + 0.35, DECK + 0.195), mat="glow_red")
    mb.build("lamp", parent=R)
    lp = empty("lamp_light", (hx, hy - 0.2, hz), parent=R)
    return R


def build_boat_engine(mats):
    R = root("boat_engine")
    mb = MB(mats)
    ex, ey = 0.0, 1.85
    mb.box((0.9, 0.35, 0.08), (ex, ey - 0.1, DECK + 0.04), mat="iron")             # suporte
    mb.box((0.55, 0.5, 0.45), (ex, ey + 0.12, DECK + 0.33), mat="rust", bevel=0.04)  # bloco do motor
    mb.box((0.57, 0.3, 0.06), (ex, ey + 0.12, DECK + 0.58), mat="iron")
    mb.cyl(0.13, 0.5, (ex + 0.38, ey + 0.05, DECK + 0.25), rot=(90, 0, 0), mat="red_paint", segs=8)  # tanque
    mb.cyl(0.04, 0.05, (ex + 0.38, ey - 0.22, DECK + 0.25), rot=(90, 0, 0), mat="brass", segs=6)
    # escapamento
    mb.cyl(0.05, 0.75, (ex - 0.2, ey + 0.3, DECK + 0.85), mat="iron", segs=6)
    mb.cyl(0.075, 0.1, (ex - 0.2, ey + 0.3, DECK + 1.25), mat="rust_d", segs=6)
    mb.cyl(0.05, 0.02, (ex - 0.2, ey + 0.3, DECK + 1.3), mat="glow_ember", segs=6)
    # manômetro + luzes
    mb.cyl(0.07, 0.03, (ex + 0.12, ey - 0.14, DECK + 0.42), rot=(90, 0, 0), mat="brass", segs=10)
    mb.cyl(0.055, 0.01, (ex + 0.12, ey - 0.16, DECK + 0.42), rot=(90, 0, 0), mat="glow_yellow", segs=10)
    mb.box((0.04, 0.02, 0.04), (ex - 0.12, ey - 0.14, DECK + 0.45), mat="glow_green")
    # manche (tiller)
    mb.cyl(0.025, 0.7, (ex + 0.05, ey - 0.35, DECK + 0.5), rot=(70, 0, 0), mat="iron", segs=6)
    mb.cyl(0.035, 0.15, (ex + 0.05, ey - 0.68, DECK + 0.62), rot=(70, 0, 0), mat="leather_d", segs=6)
    # eixo descendo até a água
    mb.cyl(0.05, 0.9, (ex, ey + 0.42, DECK - 0.15), rot=(-15, 0, 0), mat="iron", segs=6)
    mb.cyl(0.09, 0.25, (ex, ey + 0.55, -0.55), rot=(90, 0, 0), mat="iron", segs=8)   # carcaça da hélice
    mb.build("engine", parent=R)

    # hélice (gira)
    hub = (ex, ey + 0.72, -0.55)
    mb = MB(mats)
    mb.cyl(0.05, 0.08, hub, rot=(90, 0, 0), mat="brass", segs=8)
    for k in range(3):
        a = k * 120
        mb.box((0.06, 0.02, 0.2), (hub[0], hub[1], hub[2]), rot=(0, a, 0), mat="brass")
    mb.build("propeller", parent=R, pivot=hub)
    empty("exhaust_point", (ex - 0.2, ey + 0.3, DECK + 1.32), parent=R)
    return R


MODELS = [
    ("boat_base", "vehicle", build_boat_base),
    ("boat_armor", "vehicle", build_boat_armor),
    ("boat_lamp", "vehicle", build_boat_lamp),
    ("boat_engine", "vehicle", build_boat_engine),
]

if __name__ == "__main__":
    main_single(MODELS)
