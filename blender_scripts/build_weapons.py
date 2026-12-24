"""
build_weapons.py — Armas visíveis para acoplar no weapon_socket do jogador:
  weapon_melee.glb   (facão/espada de sucata com serrilha, engrenagem na guarda e fio metálico)
  weapon_ranged.glb  (besta/arpão de sucata com arco de molas, arpão de aço e mira brilhante)

Convenção de empunhadura:
  Origem (0, 0, 0) = centro do punho (encaixa direto no weapon_socket do player.glb).
  Aponta para -Y (Blender) -> +Z (Three.js), com o gume/cima em +Z.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_common import MB, root, empty, main_single  # noqa: E402


def build_weapon_melee(mats):
    R = root("weapon_melee")
    mb = MB(mats)

    # punho enrolado em couro (origem em 0,0,0)
    mb.cyl(0.032, 0.26, (0, 0.04, 0), rot=(90, 0, 0), mat="leather_d", segs=8)
    for y in (-0.04, 0.02, 0.08):
        mb.torus(0.034, 0.008, (0, y, 0), rot=(90, 0, 0), mat="rope", segs=8, tube=4)
    # pomo de parafuso/porca
    mb.cyl(0.048, 0.05, (0, 0.18, 0), rot=(90, 0, 0), mat="brass", segs=6)

    # guarda feita de meia engrenagem + barra de ferro
    mb.gear(0.085, 0.026, (0, -0.10, 0), rot=(90, 0, 0), mat="rust", teeth=8)
    mb.box((0.05, 0.04, 0.26), (0, -0.10, 0), mat="iron", bevel=0.008)

    # lâmina larga de facão/espada de sucata (perfil trapezoidal ao longo de -Y)
    # corpo principal (aço enferrujado)
    mb.box((0.026, 0.78, 0.11), (0, -0.51, 0.015), mat="rust_d")
    # fio cortante afiado (aço polido, parte inferior/frontal)
    mb.prism([(-0.012, 0.0), (0.012, 0.0), (0.0, -0.055)], 0.80, (0, -0.52, -0.035), mat="steel")
    # ponta chanfrada de facão
    mb.prism([(-0.014, -0.04), (0.014, -0.04), (0.014, 0.07), (-0.014, 0.07)], 0.18,
             (0, -0.96, 0.02), rot=(0, 0, 0), mat="steel", scale=(0.8, 1.0, 0.7))
    mb.cone(0.055, 0.20, (0, -1.0, 0.01), rot=(90, 0, 0), mat="steel", segs=4, scale=(0.35, 1.0, 1.0))

    # dentes de serra no dorso da lâmina
    for k in range(5):
        y = -0.26 - k * 0.12
        mb.cone(0.028, 0.055, (0, y, 0.085), rot=(-20, 0, 0), mat="steel", segs=4)

    # detalhe rebitado + fio energizado/aquecido sutil
    mb.cyl(0.016, 0.032, (0, -0.24, 0.02), rot=(0, 90, 0), mat="brass", segs=6)
    mb.cyl(0.016, 0.032, (0, -0.36, 0.02), rot=(0, 90, 0), mat="brass", segs=6)
    mb.box((0.030, 0.36, 0.016), (0, -0.56, 0.02), mat="glow_amber")

    mb.build("weapon_melee", parent=R)
    empty("blade_tip", (0, -1.08, 0.01), parent=R)
    return R


def build_weapon_ranged(mats):
    R = root("weapon_ranged")
    mb = MB(mats)

    # coronha e punho (origem 0,0,0 = mão do jogador)
    mb.box((0.06, 0.26, 0.12), (0, 0.14, -0.02), rot=(-10, 0, 0), mat="wood_dark", bevel=0.015)
    mb.box((0.05, 0.10, 0.14), (0, 0.0, -0.06), rot=(18, 0, 0), mat="leather", bevel=0.01)
    # corpo/trilho do arpão
    mb.box((0.09, 0.78, 0.09), (0, -0.34, 0.02), mat="wood", bevel=0.015)
    mb.box((0.06, 0.76, 0.03), (0, -0.36, 0.075), mat="iron")                     # calha metálica
    # tambor / carretel de corda sob o trilho
    mb.cyl(0.07, 0.11, (0, -0.32, -0.065), rot=(0, 90, 0), mat="brass", segs=8)
    mb.cyl(0.055, 0.08, (0, -0.32, -0.065), rot=(0, 90, 0), mat="rope", segs=8)

    # arco de molas de aço curvado para trás
    for sx in (1, -1):
        mb.box((0.42, 0.045, 0.04), (0.22 * sx, -0.64, 0.04), rot=(0, 0, -24 * sx), mat="rust", bevel=0.008)
        mb.box((0.24, 0.035, 0.035), (0.46 * sx, -0.50, 0.04), rot=(0, 0, -48 * sx), mat="steel", bevel=0.006)
        mb.cyl(0.03, 0.05, (0.55 * sx, -0.40, 0.04), mat="brass", segs=6)          # roldana na ponta
        # corda tensionada até o gatilho
        mb.box((0.55, 0.012, 0.012), (0.28 * sx, -0.31, 0.075), rot=(0, 0, 18 * sx), mat="rope")

    # arpão carregado no trilho (ponta farpada bem legível)
    mb.cyl(0.018, 0.86, (0, -0.56, 0.095), rot=(90, 0, 0), mat="steel", segs=6)
    mb.cone(0.05, 0.18, (0, -1.04, 0.095), rot=(90, 0, 0), mat="steel", segs=4)
    # farpas laterais do arpão
    for sx in (1, -1):
        mb.box((0.08, 0.02, 0.02), (0.04 * sx, -0.92, 0.095), rot=(0, 0, -35 * sx), mat="steel")

    # mira holográfica/alquímica brilhante (ciano) no topo
    mb.torus(0.045, 0.01, (0, -0.14, 0.13), rot=(90, 0, 0), mat="brass", segs=8, tube=4)
    mb.sphere(0.018, (0, -0.14, 0.13), mat="glow_cyan", segs=6, rings=4)
    mb.box((0.04, 0.14, 0.025), (0, -0.66, 0.095), mat="glow_cyan")                # guia frontal brilhante

    mb.build("weapon_ranged", parent=R)
    empty("muzzle", (0, -1.12, 0.095), parent=R)
    return R


MODELS = [
    ("weapon_melee", "weapon", build_weapon_melee),
    ("weapon_ranged", "weapon", build_weapon_ranged),
]

if __name__ == "__main__":
    main_single(MODELS)
