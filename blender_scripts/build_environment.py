"""
build_environment.py — Cenário do pântano:
  swamp_tree.glb        (árvore retorcida de cipreste/brejo com raízes e musgo pendurado)
  glow_mushroom.glb     (aglomerado de cogumelos bioluminescentes verde/ciano)
  flooded_building.glb  (prédio urbano abandonado parcialmente submerso com teto caminhável)
  dock_pier.glb         (píer modular de madeira com estacas, poste de lanterna e amarração)
  scrap_pile.glb        (pilha de sucata coletável com chapas, engrenagens e brilho sutil)

Frente = -Y (Blender) -> +Z (Three.js). Origem no chão / linha d'água (z = 0).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_common import MB, root, empty, main_single  # noqa: E402


def build_swamp_tree(mats):
    R = root("swamp_tree")
    mb = MB(mats, seed=21)

    # raízes de cipreste (joelhos/contrafuertes entrando na água/lama)
    for k in range(5):
        a = k * (2 * math.pi / 5) + 0.25
        dx, dy = math.cos(a), math.sin(a)
        mb.cyl(0.28, 1.8, (dx * 0.65, dy * 0.65, 0.55),
               rot=(math.degrees(dy * 0.65), -math.degrees(dx * 0.65), 0),
               mat="bark", segs=6, r2=0.14, jitter=0.03)
        # joelho de raiz saindo do chão
        mb.cone(0.14, 0.55, (dx * 1.45, dy * 1.45, 0.22), mat="bark", segs=5, jitter=0.02)

    # tronco segmentado e retorcido
    mb.cyl(0.55, 1.8, (0, 0, 0.9), rot=(3, -4, 0), mat="bark", segs=7, r2=0.40, jitter=0.03)
    mb.cyl(0.40, 1.9, (0.08, -0.06, 2.55), rot=(-6, 7, 15), mat="bark", segs=7, r2=0.28, jitter=0.03)
    mb.cyl(0.28, 1.5, (-0.05, 0.05, 4.0), rot=(8, -5, 0), mat="bark", segs=6, r2=0.18, jitter=0.02)

    # galhos principais + copas estilizadas + musgo pendurado (barba-de-velho)
    branches = [
        ((0.9, -0.4, 3.7), (25, 52, -20), 2.1, (1.7, -0.7, 4.4), 1.25),
        ((-1.0, 0.5, 4.1), (-28, -50, 25), 2.2, (-1.8, 0.9, 4.9), 1.35),
        ((0.2, 1.0, 4.4), (-48, 12, 0), 1.9, (0.3, 1.8, 5.1), 1.15),
        ((-0.4, -0.9, 4.6), (45, -18, 0), 1.8, (-0.7, -1.6, 5.3), 1.1),
        ((0.0, 0.0, 5.2), (4, -6, 0), 1.4, (0.0, 0.1, 5.9), 1.45),
    ]
    for loc, rot, length, crown_loc, crown_r in branches:
        mb.cyl(0.14, length, loc, rot=rot, mat="bark", segs=5, r2=0.06, jitter=0.02)
        mb.ico(crown_r, crown_loc, mat="foliage", sub=1, scale=(1.2, 1.1, 0.55), jitter=0.12)
        # tufos de musgo pendurados sob a copa
        for j in range(3):
            ox = (j - 1) * 0.45
            oy = ((j % 2) * 2 - 1) * 0.35
            h = 1.0 + (j % 2) * 0.45
            mb.cone(0.16, h, (crown_loc[0] + ox, crown_loc[1] + oy, crown_loc[2] - 0.55 - h * 0.35),
                    rot=(180, 0, j * 30), mat="hanging_moss", segs=5, jitter=0.02)

    # mancha de musgo no tronco
    mb.ico(0.35, (-0.38, -0.25, 1.3), mat="moss", sub=1, scale=(0.6, 0.9, 1.3), jitter=0.03)
    # pequeno cogumelo bioluminescente grudado na raiz (detalhe que brilha na neblina)
    mb.cyl(0.03, 0.12, (0.55, -0.55, 0.72), rot=(0, 35, 0), mat="stem", segs=5)
    mb.sphere(0.11, (0.62, -0.55, 0.78), mat="glow_green", segs=7, rings=4, scale=(1, 1, 0.45))

    mb.build("swamp_tree", parent=R)
    return R


def build_glow_mushroom(mats):
    R = root("glow_mushroom")
    mb = MB(mats, seed=22)

    # base de lama/musgo
    mb.ico(0.55, (0, 0, 0.05), mat="moss_d", sub=1, scale=(1.25, 1.15, 0.28), jitter=0.05)
    mb.ico(0.32, (0.35, -0.22, 0.06), mat="mud", sub=1, scale=(1.1, 0.9, 0.3), jitter=0.03)

    # 5 cogumelos de alturas variadas alternando emissão verde e ciano
    specs = [
        # (x, y, h, r_cap, tilt_x, tilt_y, mat_cap, mat_spots)
        (0.0, 0.0, 0.72, 0.40, 4, -5, "glow_cyan", "glow_green"),
        (-0.34, -0.18, 0.48, 0.28, 12, -16, "glow_green", "glow_cyan"),
        (0.32, 0.15, 0.54, 0.30, -10, 14, "glow_green", "glow_cyan"),
        (0.18, -0.32, 0.32, 0.19, 18, 10, "glow_cyan", "glow_green"),
        (-0.22, 0.30, 0.28, 0.17, -15, -12, "glow_cyan", "glow_green"),
    ]
    for x, y, h, rc, tx, ty, m_cap, m_spot in specs:
        # talo ligeiramente curvo
        mb.cyl(rc * 0.26, h, (x, y, h * 0.48), rot=(tx, ty, 0), mat="stem", segs=7, r2=rc * 0.17)
        top_x = x + math.sin(math.radians(ty)) * h * 0.45
        top_y = y - math.sin(math.radians(tx)) * h * 0.45
        top_z = h * 0.92
        # lamelas sob o chapéu (brilho intenso)
        mb.cyl(rc * 0.92, 0.06, (top_x, top_y, top_z - 0.02), rot=(tx, ty, 0), mat=m_cap, segs=9)
        # cúpula do chapéu
        mb.cone(rc * 1.05, rc * 0.72, (top_x, top_y, top_z + rc * 0.34), rot=(tx, ty, 0), mat=m_cap, segs=9)
        # pintinhas bioluminescentes no topo
        for k in range(3):
            a = k * 2.1 + x * 4
            sx = top_x + math.cos(a) * rc * 0.48
            sy = top_y + math.sin(a) * rc * 0.48
            mb.sphere(rc * 0.14, (sx, sy, top_z + rc * 0.32), mat=m_spot, segs=5, rings=3)

    mb.build("glow_mushroom", parent=R)
    empty("mushroom_light", (0, 0, 0.65), parent=R)
    return R


def build_flooded_building(mats):
    R = root("flooded_building")
    mb = MB(mats, seed=23)

    # prédio urbano antigo parcialmente submerso (6 x 5.4 m, 2º andar + telhado plano caminhável em z=3.6)
    # base mergulhada na água (vai até z = -1.2 para não flutuar)
    mb.box((6.0, 5.4, 1.8), (0, 0, -0.3), mat="stone_d", bevel=0.04)
    # corpo principal (reboco envelhecido)
    mb.box((5.8, 5.2, 3.0), (0, 0, 2.0), mat="plaster", bevel=0.05)
    # faixa de lodo/umidade na linha d'água
    mb.box((5.92, 5.32, 0.75), (0, 0, 0.45), mat="moss_d")
    # colunas de canto de tijolo
    for sx in (-2.85, 2.85):
        for sy in (-2.55, 2.55):
            mb.box((0.42, 0.42, 3.6), (sx, sy, 1.85), mat="brick", bevel=0.03)
    # cornija / parapeito no topo (telhado caminhável em z = 3.6)
    mb.box((6.2, 5.6, 0.24), (0, 0, 3.52), mat="stone", bevel=0.03)
    # muros baixos quebrados no parapeito (deixando aberturas para pontes)
    mb.box((2.2, 0.26, 0.55), (-1.9, -2.62, 3.9), mat="brick", bevel=0.02)
    mb.box((1.9, 0.26, 0.45), (1.85, -2.62, 3.85), mat="brick", bevel=0.02)
    mb.box((2.6, 0.26, 0.5), (-1.5, 2.62, 3.88), mat="brick", bevel=0.02)
    mb.box((0.26, 2.2, 0.45), (-2.92, 1.2, 3.85), mat="stone_d", bevel=0.02)
    mb.box((0.26, 2.4, 0.55), (2.92, -1.0, 3.9), mat="stone_d", bevel=0.02)

    # janelas (frente e trás, algumas com tábuas, 1 com brilho misterioso)
    for x in (-1.5, 0.0, 1.5):
        # frente (-Y)
        mat_w = "glow_green" if x == 0.0 else "dark"
        mb.box((0.85, 0.14, 1.15), (x, -2.6, 2.1), mat=mat_w)
        mb.box((1.05, 0.22, 0.12), (x, -2.64, 1.48), mat="stone")
        mb.box((1.02, 0.2, 0.12), (x, -2.62, 2.72), mat="stone")
        if x != 0.0:
            mb.box((1.0, 0.07, 0.14), (x, -2.69, 1.95), rot=(0, 12 if x < 0 else -10, 0), mat="wood_rot")
        # trás (+Y)
        mb.box((0.85, 0.14, 1.15), (x, 2.6, 2.1), mat="dark")
        mb.box((1.05, 0.22, 0.12), (x, 2.64, 1.48), mat="stone")

    # janelas laterais
    for sy in (-1.1, 1.1):
        for sx in (-2.9, 2.9):
            mb.box((0.14, 0.85, 1.1), (sx, sy, 2.1), mat="dark")

    # toldo enferrujado inclinado + escada lateral saindo da água
    mb.box((2.4, 0.9, 0.06), (0.0, -3.05, 1.32), rot=(16, 0, 0), mat="rust")
    # caixa d'água / casinhola no telhado (silhueta urbana)
    mb.box((1.5, 1.3, 1.2), (1.7, 1.4, 4.2), mat="stone_d", bevel=0.03)
    mb.box((1.65, 1.45, 0.12), (1.7, 1.4, 4.84), mat="rust", bevel=0.02)
    mb.cyl(0.14, 0.9, (-1.9, 1.6, 4.05), mat="rust_d", segs=6)  # tubo/ventilação
    # musgo e trepadeiras
    for loc in ((-2.4, -2.65, 1.1), (2.2, -2.65, 2.8), (-2.95, 0.2, 2.6), (0.4, 1.5, 3.68)):
        mb.ico(0.45, loc, mat="moss", sub=1, scale=(1.2, 0.8, 0.55), jitter=0.06)

    mb.build("flooded_building", parent=R)
    return R


def build_dock_pier(mats):
    R = root("dock_pier")
    mb = MB(mats, seed=24)

    # píer modular 4.0 m (X) x 6.0 m (Y), deck em z = 0.55 (compatível com barco)
    # 8 estacas robustas descendo abaixo da água
    for sx in (-1.75, 1.75):
        for y in (-2.6, -0.9, 0.9, 2.6):
            h = 2.4 if y in (-2.6, 2.6) else 1.9
            zc = 0.55 + (h - 1.7) * 0.5 - 0.5
            mb.cyl(0.15, h, (sx, y, zc), mat="wood_dark", segs=7, jitter=0.012)
            # faixa de lodo na linha d'água
            mb.cyl(0.16, 0.4, (sx, y, 0.05), mat="moss_d", segs=7)

    # longarinas longitudinais e transversais
    for sx in (-1.55, 0.0, 1.55):
        mb.box((0.18, 5.8, 0.2), (sx, 0, 0.40), mat="wood_dark")
    for y in (-2.6, -0.9, 0.9, 2.6):
        mb.box((3.7, 0.18, 0.18), (0, y, 0.38), mat="wood_dark")

    # tábuas do deck (com pequenas variações orgânicas)
    n_planks = 16
    for k in range(n_planks):
        y = -2.8 + k * 0.373
        mat = "wood" if k % 3 != 0 else ("wood_light" if k % 2 == 0 else "wood_rot")
        tilt = ((k * 17) % 5 - 2) * 0.6
        mb.box((3.85, 0.31, 0.07), (0, y, 0.535), rot=(0, tilt, (k % 3 - 1) * 0.5), mat=mat, bevel=0.008)

    # cabeços de amarração com corda nas pontas
    for sx in (-1.65, 1.65):
        mb.cyl(0.12, 0.45, (sx, -2.55, 0.78), mat="iron", segs=8)
        mb.cyl(0.15, 0.07, (sx, -2.55, 1.0), mat="iron", segs=8)
        mb.torus(0.15, 0.035, (sx, -2.55, 0.72), mat="rope", segs=8, tube=4)

    # pneu para-choque na lateral
    mb.torus(0.26, 0.09, (1.98, -1.6, 0.25), rot=(0, 90, 0), mat="tire", segs=10, tube=5)
    mb.torus(0.26, 0.09, (-1.98, 0.2, 0.25), rot=(0, 90, 0), mat="tire", segs=10, tube=5)

    # poste de lanterna no canto frontal-esquerdo (guiando na neblina)
    px, py = 1.72, -2.4
    mb.cyl(0.08, 2.5, (px, py, 1.8), mat="wood_dark", segs=6)
    mb.box((0.55, 0.08, 0.08), (px - 0.22, py, 3.0), mat="iron")
    mb.cyl(0.015, 0.2, (px - 0.45, py, 2.86), mat="iron", segs=4)
    mb.cone(0.14, 0.11, (px - 0.45, py, 2.75), mat="iron", segs=8)
    mb.cyl(0.11, 0.22, (px - 0.45, py, 2.58), mat="glow_amber", segs=8)
    mb.cyl(0.12, 0.04, (px - 0.45, py, 2.45), mat="iron", segs=8)

    # caixote de suprimentos no fundo do píer
    mb.box((0.65, 0.65, 0.55), (-1.2, 2.1, 0.85), rot=(0, 0, 12), mat="wood_light", bevel=0.02)

    mb.build("dock_pier", parent=R)
    empty("pier_light", (px - 0.45, py, 2.58), parent=R)
    return R


def build_scrap_pile(mats):
    R = root("scrap_pile")
    mb = MB(mats, seed=25)

    # monte base de terra/lodo com sucata
    mb.ico(0.85, (0, 0, 0.18), mat="mud", sub=1, scale=(1.2, 1.1, 0.42), jitter=0.08)

    # chapas enferrujadas empilhadas em ângulos variados
    mb.box((1.0, 0.72, 0.06), (-0.18, 0.08, 0.34), rot=(14, -22, 18), mat="rust", bevel=0.01)
    mb.box((0.85, 0.62, 0.05), (0.26, -0.15, 0.30), rot=(-18, 24, -35), mat="rust_d", bevel=0.01)
    mb.box((0.7, 0.5, 0.05), (0.05, 0.22, 0.52), rot=(28, 12, 55), mat="iron", bevel=0.01)

    # engrenagens metálicas bem legíveis (silhueta de recurso coletável!)
    mb.gear(0.28, 0.07, (-0.32, -0.35, 0.36), rot=(65, 18, 15), mat="brass", teeth=8)
    mb.gear(0.22, 0.06, (0.38, 0.28, 0.42), rot=(35, -40, 20), mat="steel", teeth=7)

    # canos e barril amassado
    mb.cyl(0.07, 1.15, (0.12, -0.12, 0.46), rot=(72, 25, -30), mat="copper", segs=6)
    mb.cyl(0.06, 0.95, (-0.25, 0.25, 0.42), rot=(58, -32, 42), mat="iron", segs=6)
    mb.cyl(0.24, 0.55, (0.48, -0.25, 0.24), rot=(85, 0, 40), mat="rust", segs=8, jitter=0.02)

    # núcleo/bateria brilhante no topo para destacar o coletável na neblina
    mb.cyl(0.11, 0.26, (0.0, -0.05, 0.68), rot=(10, -12, 0), mat="iron", segs=8)
    mb.cyl(0.09, 0.14, (0.0, -0.05, 0.68), rot=(10, -12, 0), mat="glow_amber", segs=8)
    mb.box((0.18, 0.14, 0.09), (-0.15, -0.22, 0.55), rot=(0, 15, 25), mat="yellow_paint", bevel=0.01)

    mb.build("scrap_pile", parent=R)
    return R


MODELS = [
    ("swamp_tree", "prop", build_swamp_tree),
    ("glow_mushroom", "prop", build_glow_mushroom),
    ("flooded_building", "building", build_flooded_building),
    ("dock_pier", "building", build_dock_pier),
    ("scrap_pile", "prop", build_scrap_pile),
]

if __name__ == "__main__":
    main_single(MODELS)
