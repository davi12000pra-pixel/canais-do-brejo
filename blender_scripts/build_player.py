"""
build_player.py — Explorador estilizado com mochila e lanterna.

Partes nomeadas (para animação procedural no Three.js):
  body, head, arm_L, arm_R, leg_L, leg_R
  arm_L contém a lanterna; empty "lantern_light" marca onde pôr a PointLight.
  empty "weapon_socket" (filho de arm_R) = mão direita para prender weapon_*.glb.
Pivôs: pernas no quadril, braços no ombro, cabeça no pescoço.
Frente = -Y (Blender) -> +Z (Three.js). Altura ~1,75 m.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_common import MB, root, empty, main_single  # noqa: E402


def build_player(mats):
    R = root("player")

    # ---------------- pernas ----------------
    for side, sx in (("L", 1), ("R", -1)):
        x = 0.12 * sx
        mb = MB(mats)
        mb.box((0.17, 0.19, 0.5), (x, 0, 0.58), mat="cloth_brown", bevel=0.02)       # calça
        mb.box((0.18, 0.2, 0.08), (x, 0, 0.36), mat="leather_d")                       # joelheira/faixa
        mb.box((0.2, 0.3, 0.2), (x, -0.03, 0.13), mat="leather", bevel=0.03)           # bota
        mb.box((0.22, 0.32, 0.05), (x, -0.03, 0.025), mat="dark")                      # sola
        mb.box((0.21, 0.2, 0.05), (x, 0, 0.25), mat="leather_d")                       # cano da bota
        mb.build(f"leg_{side}", parent=R, pivot=(x, 0, 0.85))

    # ---------------- corpo ----------------
    mb = MB(mats)
    mb.box((0.46, 0.3, 0.5), (0, 0, 1.13), mat="cloth_teal", bevel=0.04)              # jaqueta
    mb.box((0.48, 0.32, 0.14), (0, 0, 0.92), mat="cloth_teal_d", bevel=0.02)          # barra da jaqueta
    mb.box((0.5, 0.34, 0.07), (0, 0, 0.88), mat="leather_d")                           # cinto
    mb.box((0.08, 0.02, 0.06), (0, -0.175, 0.88), mat="brass")                         # fivela
    mb.box((0.1, 0.06, 0.1), (0.2, -0.13, 0.9), mat="leather", bevel=0.01)             # bolsinha
    mb.box((0.03, 0.02, 0.42), (0, -0.155, 1.13), mat="cloth_teal_d")                  # zíper/faixa
    mb.cyl(0.17, 0.09, (0, 0, 1.40), mat="cloth_red", segs=10)                          # cachecol
    mb.box((0.09, 0.03, 0.22), (0.06, -0.17, 1.28), rot=(0, 10, 0), mat="cloth_red")   # ponta do cachecol
    # alças da mochila
    for sx in (1, -1):
        mb.box((0.06, 0.02, 0.46), (0.13 * sx, -0.158, 1.14), mat="leather_d")
    # mochila
    mb.box((0.42, 0.22, 0.5), (0, 0.27, 1.12), mat="leather", bevel=0.04)
    mb.box((0.36, 0.06, 0.24), (0, 0.4, 1.02), mat="leather_d", bevel=0.02)           # bolso traseiro
    mb.box((0.06, 0.03, 0.06), (0, 0.435, 1.1), mat="brass")                            # fecho
    mb.cyl(0.09, 0.5, (0, 0.27, 1.44), rot=(0, 90, 0), mat="cloth_red", segs=8)       # saco de dormir
    for sx in (0.15, -0.15):
        mb.cyl(0.095, 0.03, (sx, 0.27, 1.44), rot=(0, 90, 0), mat="leather_d", segs=8)
    mb.gear(0.08, 0.025, (0.225, 0.3, 1.18), rot=(0, 90, 0), mat="rust", teeth=8)     # engrenagem pendurada
    mb.cyl(0.035, 0.55, (-0.18, 0.33, 1.25), rot=(8, 0, 0), mat="iron", segs=6)       # cano/ferramenta
    mb.cyl(0.05, 0.08, (0.12, 0.27, 0.82), mat="steel", segs=8)                         # caneca
    body = mb.build("body", parent=R, pivot=(0, 0, 0.9))

    # ---------------- cabeça ----------------
    mb = MB(mats)
    mb.box((0.1, 0.1, 0.08), (0, 0, 1.46), mat="skin")                                  # pescoço
    mb.sphere(0.19, (0, 0, 1.62), mat="skin", segs=12, rings=8, scale=(1, 0.95, 1.02))
    for sx in (1, -1):
        mb.sphere(0.03, (0.07 * sx, -0.17, 1.63), mat="eye_dark", segs=6, rings=4)     # olhos
        mb.sphere(0.04, (0.185 * sx, 0, 1.61), mat="skin", segs=6, rings=4, scale=(0.5, 1, 1.2))  # orelhas
    mb.box((0.05, 0.06, 0.07), (0, -0.19, 1.59), mat="skin", bevel=0.01)               # nariz
    mb.box((0.3, 0.12, 0.08), (0, 0.02, 1.52), rot=(-10, 0, 0), mat="leather_d")       # cabelo/nuca
    # chapéu de explorador
    mb.cyl(0.31, 0.03, (0, 0, 1.76), mat="leather", segs=14)                             # aba
    mb.cyl(0.18, 0.17, (0, 0, 1.86), mat="leather", segs=12, r2=0.15)                   # copa
    mb.cyl(0.183, 0.04, (0, 0, 1.8), mat="leather_d", segs=12)                           # fita
    # óculos de proteção no chapéu
    for sx in (1, -1):
        mb.cyl(0.045, 0.04, (0.07 * sx, -0.165, 1.86), rot=(90, 0, 0), mat="brass", segs=8)
        mb.cyl(0.035, 0.02, (0.07 * sx, -0.19, 1.86), rot=(90, 0, 0), mat="glow_cyan", segs=8)
    mb.build("head", parent=R, pivot=(0, 0, 1.45))

    # ---------------- braços ----------------
    for side, sx in (("L", 1), ("R", -1)):
        x = 0.31 * sx
        mb = MB(mats)
        mb.sphere(0.085, (x, 0, 1.35), mat="cloth_teal", segs=8, rings=5)               # ombro
        mb.box((0.13, 0.14, 0.4), (x, 0, 1.13), mat="cloth_teal", bevel=0.02)            # manga
        mb.box((0.14, 0.15, 0.06), (x, 0, 0.95), mat="cloth_teal_d")                     # punho
        mb.box((0.12, 0.13, 0.12), (x, 0, 0.86), mat="leather_d", bevel=0.02)            # luva
        if side == "R":
            mb.box((0.17, 0.18, 0.1), (x, 0, 1.36), mat="rust", bevel=0.02)              # ombreira de sucata
            arm = mb.build("arm_R", parent=R, pivot=(x, 0, 1.36))
            empty("weapon_socket", (x, -0.02, 0.84), parent=arm)
        else:
            # lanterna na mão esquerda
            lx, ly, lz = x, -0.06, 0.66
            mb.torus(0.05, 0.008, (lx, ly, lz + 0.17), rot=(90, 0, 0), mat="iron", segs=8, tube=4)  # alça
            mb.cyl(0.075, 0.03, (lx, ly, lz + 0.1), mat="iron", segs=8)                 # tampa
            mb.cone(0.075, 0.07, (lx, ly, lz + 0.145), mat="iron", segs=8)              # chapéu
            mb.cyl(0.055, 0.12, (lx, ly, lz + 0.02), mat="glow_amber", segs=8)          # vidro brilhante
            for k in range(4):                                                            # grade
                import math
                a = math.pi / 4 + k * math.pi / 2
                mb.box((0.012, 0.012, 0.13), (lx + 0.06 * math.cos(a), ly + 0.06 * math.sin(a), lz + 0.02), mat="iron")
            mb.cyl(0.075, 0.03, (lx, ly, lz - 0.055), mat="iron", segs=8)               # base
            arm = mb.build("arm_L", parent=R, pivot=(x, 0, 1.36))
            empty("lantern_light", (lx, ly, lz + 0.02), parent=arm)
    return R


MODELS = [("player", "character", build_player)]

if __name__ == "__main__":
    main_single(MODELS)
