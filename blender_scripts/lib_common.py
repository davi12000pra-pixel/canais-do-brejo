"""
lib_common.py — utilitários compartilhados dos scripts de assets de "Canais do Brejo".

Convenções (contrato Blender -> Three.js):
  * 1 unidade = 1 metro. Blender é Z-up; exportamos com export_yup=True.
  * Frente do modelo = -Y no Blender  (vira +Z no Three.js).
  * Origem = centro da base (pé no chão / linha d'água em z = 0).
  * Materiais PBR (Principled BSDF) só com fatores (sem texturas) -> arquivos leves.
  * Emissivos usam Emission Strength > 1 (KHR_materials_emissive_strength) para "brilhar na neblina".

Toda a geometria é criada via bmesh direto (sem bpy.ops de malha) -> rápido e estável em modo headless.
"""
import bpy
import bmesh
import math
import os
import random
import sys
import json
import time
from mathutils import Matrix, Vector, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.normpath(os.path.join(HERE, "..", "public", "models"))

# Limites de "leveza" por categoria (triângulos)
TRI_BUDGET = {
    "character": 2500,
    "boss": 6000,
    "building": 6000,
    "prop": 2500,
    "vehicle": 3000,
    "weapon": 800,
}


# ---------------------------------------------------------------------------
# Cores / materiais
# ---------------------------------------------------------------------------
def _srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hexcol(h, alpha=1.0):
    h = h.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    return (_srgb_to_linear(r), _srgb_to_linear(g), _srgb_to_linear(b), alpha)


# Paleta global: nome -> (cor sRGB, roughness, metallic, cor emissiva, força emissiva)
PALETTE = {
    # tecidos / pele
    "skin":         ("#d9a07a", 0.75, 0.0, None, 0),
    "skin_goblin":  ("#6f9a3a", 0.7, 0.0, None, 0),
    "skin_goblin_d": ("#4d7027", 0.75, 0.0, None, 0),
    "skin_duende":  ("#c9a27e", 0.75, 0.0, None, 0),
    "cloth_teal":   ("#2f6b6b", 0.85, 0.0, None, 0),
    "cloth_teal_d": ("#1f4a4c", 0.85, 0.0, None, 0),
    "cloth_brown":  ("#5a4030", 0.9, 0.0, None, 0),
    "cloth_rag":    ("#6b5a3a", 0.95, 0.0, None, 0),
    "cloth_red":    ("#a8442c", 0.85, 0.0, None, 0),
    "cloth_purple": ("#4b2d6b", 0.8, 0.0, None, 0),
    "cloth_purple_d": ("#2e1b45", 0.8, 0.0, None, 0),
    "beard":        ("#e6e1d3", 0.9, 0.0, None, 0),
    "leather":      ("#6e4425", 0.7, 0.0, None, 0),
    "leather_d":    ("#3e2615", 0.75, 0.0, None, 0),
    "rope":         ("#b39a6a", 0.95, 0.0, None, 0),
    "dark":         ("#16120f", 0.9, 0.0, None, 0),
    "eye_dark":     ("#0d0d0d", 0.3, 0.0, None, 0),
    # madeira / pedra / natureza
    "wood":         ("#7a5432", 0.85, 0.0, None, 0),
    "wood_light":   ("#9b7449", 0.85, 0.0, None, 0),
    "wood_dark":    ("#4a3220", 0.9, 0.0, None, 0),
    "wood_rot":     ("#4e4a35", 0.95, 0.0, None, 0),
    "wood_paint":   ("#5b7f86", 0.8, 0.0, None, 0),
    "stone":        ("#6f726b", 0.9, 0.0, None, 0),
    "stone_d":      ("#4a4d48", 0.92, 0.0, None, 0),
    "stone_light":  ("#8d8d82", 0.9, 0.0, None, 0),
    "brick":        ("#8a4b37", 0.9, 0.0, None, 0),
    "moss":         ("#3f5e26", 0.95, 0.0, None, 0),
    "moss_d":       ("#2b4219", 0.95, 0.0, None, 0),
    "foliage":      ("#45552a", 0.9, 0.0, None, 0),
    "bark":         ("#3d3328", 0.95, 0.0, None, 0),
    "hanging_moss": ("#7d8a63", 0.95, 0.0, None, 0),
    "mud":          ("#3b3423", 0.95, 0.0, None, 0),
    "stem":         ("#d8d2b8", 0.7, 0.0, None, 0),
    "plaster":      ("#8f8a78", 0.92, 0.0, None, 0),
    "roof_tile":    ("#5e3b2e", 0.85, 0.0, None, 0),
    "white_paint":  ("#cfcbbd", 0.8, 0.0, None, 0),
    "red_paint":    ("#9c2f25", 0.75, 0.0, None, 0),
    "yellow_paint": ("#d1a326", 0.7, 0.1, None, 0),
    # metais
    "rust":         ("#8a4a28", 0.8, 0.55, None, 0),
    "rust_d":       ("#5a3020", 0.85, 0.5, None, 0),
    "iron":         ("#3d3f42", 0.55, 0.85, None, 0),
    "steel":        ("#a9adb1", 0.35, 0.95, None, 0),
    "brass":        ("#c08a3e", 0.35, 1.0, None, 0),
    "copper":       ("#b5653a", 0.4, 1.0, None, 0),
    "gold":         ("#e0b040", 0.25, 1.0, None, 0),
    "tire":         ("#1e1e1e", 0.9, 0.0, None, 0),
    # lodo
    "slime":        ("#4f5a1f", 0.25, 0.0, None, 0),
    "slime_d":      ("#333b14", 0.3, 0.0, None, 0),
    # emissivos (brilham na neblina)
    "glow_amber":   ("#ffb347", 0.4, 0.0, "#ffb347", 6.0),
    "glow_fire":    ("#ff6a1a", 0.5, 0.0, "#ff5a10", 8.0),
    "glow_ember":   ("#ff7a2a", 0.6, 0.0, "#ff4a10", 3.0),
    "glow_green":   ("#7dff6a", 0.3, 0.0, "#5dff4a", 5.0),
    "glow_cyan":    ("#5ff3ff", 0.3, 0.0, "#3fe8ff", 5.0),
    "glow_magenta": ("#ff5ce1", 0.3, 0.0, "#ff3cd8", 4.0),
    "glow_yellow":  ("#fff27a", 0.3, 0.0, "#ffe94a", 6.0),
    "glow_red":     ("#ff3a2a", 0.3, 0.0, "#ff2a1a", 6.0),
    "glow_window":  ("#ffcf7a", 0.5, 0.0, "#ffb45a", 3.5),
    "glow_lamp":    ("#fff3c4", 0.2, 0.0, "#ffe7a0", 10.0),
    "glow_eye_y":   ("#ffe04a", 0.3, 0.0, "#ffd21a", 7.0),
    "glass_dim":    ("#2a4a4a", 0.15, 0.2, "#1c6060", 0.6),
}


class Mats:
    """Cache de materiais por modelo (recriado a cada reset de cena)."""

    def __init__(self):
        self.cache = {}

    def get(self, key):
        if key in self.cache:
            return self.cache[key]
        if key not in PALETTE:
            raise KeyError(f"Material '{key}' não está na PALETTE")
        col, rough, metal, emit, strength = PALETTE[key]
        m = bpy.data.materials.new("mat_" + key)
        try:
            m.use_nodes = True
        except Exception:
            pass
        base = hexcol(col)
        m.diffuse_color = base
        bsdf = None
        if m.node_tree:
            bsdf = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf:
            bsdf.inputs["Base Color"].default_value = base
            bsdf.inputs["Roughness"].default_value = rough
            bsdf.inputs["Metallic"].default_value = metal
            if emit:
                k = "Emission Color" if "Emission Color" in bsdf.inputs else "Emission"
                bsdf.inputs[k].default_value = hexcol(emit)
                bsdf.inputs["Emission Strength"].default_value = strength
        self.cache[key] = m
        return m


# ---------------------------------------------------------------------------
# Cena
# ---------------------------------------------------------------------------
def reset_scene():
    """Remove todos os dados da cena para montar um modelo novo."""
    for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.materials,
                 bpy.data.cameras, bpy.data.lights, bpy.data.curves, bpy.data.images):
        for item in list(coll):
            coll.remove(item)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)


def _link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def world_loc(obj):
    """Posição no mundo somando a cadeia de pais (sem rotação nos pais)."""
    v = Vector((0, 0, 0))
    o = obj
    while o is not None:
        v += o.location
        o = o.parent
    return v


def root(name):
    """Empty raiz do modelo (vira o nó principal do glTF)."""
    e = bpy.data.objects.new(name, None)
    e.empty_display_type = "PLAIN_AXES"
    return _link(e)


def empty(name, loc, parent=None):
    """Empty auxiliar (soquete de arma, ponto de luz…) em coordenada de mundo."""
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.1
    _link(e)
    loc = Vector(loc)
    if parent is not None:
        e.parent = parent
        e.location = loc - world_loc(parent)
    else:
        e.location = loc
    return e


def _xf(loc, rot, scale):
    if isinstance(scale, (int, float)):
        scale = (scale, scale, scale)
    r = Euler([math.radians(a) for a in rot], "XYZ").to_matrix().to_4x4()
    s = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    return Matrix.Translation(Vector(loc)) @ r @ s


# ---------------------------------------------------------------------------
# MeshBuilder: acumula primitivas num bmesh e vira UM objeto (multi-material)
# ---------------------------------------------------------------------------
class MB:
    def __init__(self, mats, seed=1):
        self.bm = bmesh.new()
        self.mats = mats
        self.mat_list = []
        self.rng = random.Random(seed)

    # -- internos --
    def _mi(self, key):
        m = self.mats.get(key)
        if m not in self.mat_list:
            self.mat_list.append(m)
        return self.mat_list.index(m)

    def _paint(self, verts, key):
        mi = self._mi(key)
        faces = set()
        for v in verts:
            faces.update(v.link_faces)
        for f in faces:
            f.material_index = mi
            f.smooth = False
        return faces

    def _jitter(self, verts, amount):
        if amount <= 0:
            return
        for v in verts:
            v.co += Vector((self.rng.uniform(-amount, amount),
                            self.rng.uniform(-amount, amount),
                            self.rng.uniform(-amount, amount)))

    # -- primitivas --
    def box(self, size, loc=(0, 0, 0), rot=(0, 0, 0), mat="wood", bevel=0.0, jitter=0.0):
        r = bmesh.ops.create_cube(self.bm, size=1.0, matrix=_xf(loc, rot, size))
        verts = r["verts"]
        faces = self._paint(verts, mat)
        if bevel > 0:
            edges = list({e for v in verts for e in v.link_edges})
            res = bmesh.ops.bevel(self.bm, geom=edges + list(verts), offset=bevel,
                                  offset_type="OFFSET", segments=1, profile=0.5,
                                  affect="EDGES", clamp_overlap=True)
            mi = self._mi(mat)
            for f in res.get("faces", []):
                f.material_index = mi
                f.smooth = False
            verts = list({v for f in list(faces) + list(res.get("faces", [])) if f.is_valid for v in f.verts})
        self._jitter(verts, jitter)
        return self

    def cyl(self, r, depth, loc=(0, 0, 0), rot=(0, 0, 0), mat="wood", segs=8, r2=None,
            cap=True, scale=(1, 1, 1), jitter=0.0):
        """Cilindro/cone ao longo do eixo Z local, centrado em loc."""
        r2 = r if r2 is None else r2
        res = bmesh.ops.create_cone(self.bm, cap_ends=cap, cap_tris=False, segments=segs,
                                    radius1=r, radius2=r2, depth=depth,
                                    matrix=_xf(loc, rot, scale))
        self._paint(res["verts"], mat)
        self._jitter(res["verts"], jitter)
        return self

    def cone(self, r, depth, loc=(0, 0, 0), rot=(0, 0, 0), mat="wood", segs=8, scale=(1, 1, 1), jitter=0.0):
        return self.cyl(r, depth, loc, rot, mat, segs, r2=0.0, scale=scale, jitter=jitter)

    def sphere(self, r, loc=(0, 0, 0), rot=(0, 0, 0), mat="skin", segs=10, rings=7,
               scale=(1, 1, 1), jitter=0.0):
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=segs, v_segments=rings, radius=r,
                                        matrix=_xf(loc, rot, scale))
        self._paint(res["verts"], mat)
        self._jitter(res["verts"], jitter)
        return self

    def ico(self, r, loc=(0, 0, 0), rot=(0, 0, 0), mat="stone", sub=1, scale=(1, 1, 1), jitter=0.0):
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=r,
                                         matrix=_xf(loc, rot, scale))
        self._paint(res["verts"], mat)
        self._jitter(res["verts"], jitter)
        return self

    def torus(self, R, r, loc=(0, 0, 0), rot=(0, 0, 0), mat="rope", segs=10, tube=5,
              scale=(1, 1, 1), arc=360.0):
        """Toro no plano XY local (eixo Z). arc<360 gera um arco aberto (sem tampas)."""
        M = _xf(loc, rot, scale)
        closed = arc >= 359.9
        n_major = segs if closed else segs + 1
        rows = []
        for i in range(n_major):
            a = math.radians(arc) * i / segs
            ring = []
            for j in range(tube):
                b = 2 * math.pi * j / tube
                p = Vector(((R + r * math.cos(b)) * math.cos(a),
                            (R + r * math.cos(b)) * math.sin(a),
                            r * math.sin(b)))
                ring.append(self.bm.verts.new(M @ p))
            rows.append(ring)
        new_verts = [v for row in rows for v in row]
        last = n_major if closed else n_major - 1
        for i in range(last):
            a_row, b_row = rows[i], rows[(i + 1) % n_major]
            for j in range(tube):
                self.bm.faces.new((a_row[j], b_row[j], b_row[(j + 1) % tube], a_row[(j + 1) % tube]))
        self._paint(new_verts, mat)
        return self

    def prism(self, pts, depth, loc=(0, 0, 0), rot=(0, 0, 0), mat="wood", scale=(1, 1, 1)):
        """Extruda um polígono 2D (pontos no plano XZ local) ao longo de Y (espessura=depth)."""
        M = _xf(loc, rot, scale)
        h = depth / 2.0
        front = [self.bm.verts.new(M @ Vector((x, -h, z))) for x, z in pts]
        back = [self.bm.verts.new(M @ Vector((x, h, z))) for x, z in pts]
        n = len(pts)
        self.bm.faces.new(front[::-1])
        self.bm.faces.new(back)
        for i in range(n):
            j = (i + 1) % n
            self.bm.faces.new((front[i], front[j], back[j], back[i]))
        self._paint(front + back, mat)
        return self

    def gear(self, r, thick, loc=(0, 0, 0), rot=(0, 0, 0), mat="rust", teeth=8, tooth=0.25):
        """Engrenagem low-poly: cilindro + dentes em caixa."""
        self.cyl(r, thick, loc, rot, mat, segs=max(8, teeth))
        M = _xf(loc, rot, 1.0)
        for i in range(teeth):
            a = 2 * math.pi * i / teeth
            p = M @ Vector((math.cos(a) * (r + tooth * r * 0.5), math.sin(a) * (r + tooth * r * 0.5), 0))
            rr = Euler([math.radians(x) for x in rot], "XYZ").to_matrix()
            m2 = Matrix.Translation(p) @ rr.to_4x4() @ Matrix.Rotation(a, 4, "Z") @ \
                Matrix.Diagonal((tooth * r, tooth * r * 0.9, thick, 1.0))
            res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=m2)
            self._paint(res["verts"], mat)
        return self

    # -- finalização --
    def build(self, name, parent=None, pivot=(0, 0, 0)):
        """Converte em objeto. pivot = ponto (mundo) que vira a origem do objeto."""
        pv = Vector(pivot)
        if self.bm.verts:
            bmesh.ops.translate(self.bm, verts=list(self.bm.verts), vec=-pv)
            bmesh.ops.recalc_face_normals(self.bm, faces=list(self.bm.faces))
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mat_list:
            me.materials.append(m)
        obj = _link(bpy.data.objects.new(name, me))
        if parent is not None:
            obj.parent = parent
            obj.location = pv - world_loc(parent)
        else:
            obj.location = pv
        return obj


# ---------------------------------------------------------------------------
# Exportação / relatório
# ---------------------------------------------------------------------------
def tri_count():
    total = 0
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            total += sum(len(p.vertices) - 2 for p in o.data.polygons)
    return total


def export_glb(name):
    os.makedirs(OUT_DIR, exist_ok=True)
    path = os.path.join(OUT_DIR, name + ".glb")
    kwargs = dict(filepath=path, export_format="GLB", use_selection=False,
                  export_apply=True, export_yup=True, export_animations=False,
                  export_cameras=False, export_lights=False, export_extras=False)
    try:
        bpy.ops.export_scene.gltf(**kwargs)
    except TypeError:
        # versões diferentes do exportador: tenta o mínimo
        bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True)
    return path


def run_models(models, only=None):
    """models: lista de (nome, categoria, função(mats)). Retorna lista de resultados."""
    results = []
    for name, cat, fn in models:
        if only and name not in only:
            continue
        t0 = time.time()
        entry = {"name": name, "category": cat}
        try:
            reset_scene()
            fn(Mats())
            tris = tri_count()
            path = export_glb(name)
            size = os.path.getsize(path)
            budget = TRI_BUDGET.get(cat, 3000)
            entry.update(ok=True, tris=tris, bytes=size, budget=budget,
                         over_budget=tris > budget, seconds=round(time.time() - t0, 2))
            flag = "  ⚠ ACIMA DO ORÇAMENTO" if tris > budget else ""
            print(f"[OK] {name:22s} {tris:6d} tris  {size / 1024:7.1f} KB{flag}")
        except Exception as exc:  # noqa
            import traceback
            traceback.print_exc()
            entry.update(ok=False, error=str(exc))
            print(f"[ERRO] {name}: {exc}")
        results.append(entry)
    return results


def main_single(models):
    """Permite rodar um script isolado: blender -b -P build_x.py [-- nome1 nome2]"""
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    res = run_models(models, only=set(argv) or None)
    if not all(r["ok"] for r in res):
        sys.exit(1)
