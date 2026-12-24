"""
build_all.py — Orquestrador que gera TODOS os 24 modelos .glb de "Canais do Brejo".

Uso:
  blender --background --factory-startup --python blender_scripts/build_all.py
  blender --background --factory-startup --python blender_scripts/build_all.py -- player boat_base
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from lib_common import OUT_DIR, run_models  # noqa: E402
import build_player       # noqa: E402
import build_boat         # noqa: E402
import build_buildings    # noqa: E402
import build_environment  # noqa: E402
import build_enemies      # noqa: E402
import build_weapons      # noqa: E402

ALL_MODELS = (
    build_player.MODELS
    + build_boat.MODELS
    + build_buildings.MODELS
    + build_environment.MODELS
    + build_enemies.MODELS
    + build_weapons.MODELS
)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only = set(argv) or None

    print("=" * 64)
    print(f"Canais do Brejo — Gerando assets 3D em {OUT_DIR}")
    print("=" * 64)

    results = run_models(ALL_MODELS, only=only)

    ok = [r for r in results if r["ok"]]
    fail = [r for r in results if not r["ok"]]
    over = [r for r in ok if r.get("over_budget")]
    total_kb = sum(r["bytes"] for r in ok) / 1024.0
    total_tris = sum(r["tris"] for r in ok)

    print("-" * 64)
    print(f"Exportados: {len(ok)}/{len(results)} | Total: {total_tris:,} tris | {total_kb:.1f} KB")
    if over:
        print("Acima do orçamento:", ", ".join(r["name"] for r in over))
    if fail:
        print("FALHAS:", ", ".join(r["name"] for r in fail))

    # Salva manifesto JSON para verificação e galeria de modelos
    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    if not only:
        with open(manifest_path, "w", encoding="utf-8") as f:
            json.dump({"models": results, "total_tris": total_tris, "total_kb": round(total_kb, 1)}, f, indent=2)
        print(f"Manifesto salvo em: {manifest_path}")

    if fail:
        sys.exit(1)


if __name__ == "__main__":
    main()
