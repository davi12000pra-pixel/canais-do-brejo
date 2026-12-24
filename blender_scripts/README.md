# blender_scripts/

Scripts Python (`bpy`) para gerar em modo **headless** os 24 modelos low-poly PBR `.glb` de **Canais do Brejo** em `public/models/`.

## Estrutura

| Arquivo | Modelos exportados |
|---|---|
| `lib_common.py` | Paleta PBR + emissivos (`KHR_materials_emissive_strength`), construtor `bmesh` (`MB`), exportador glTF/GLB e relatório de orçamento de triângulos |
| `build_player.py` | `player.glb` |
| `build_boat.py` | `boat_base.glb`, `boat_armor.glb`, `boat_lamp.glb`, `boat_engine.glb` |
| `build_buildings.py` | `forge_{ruin,rebuilt}.glb`, `shipyard_{ruin,rebuilt}.glb`, `lighthouse_{ruin,rebuilt}.glb`, `npc_house_{ruin,rebuilt}.glb` |
| `build_environment.py` | `swamp_tree.glb`, `glow_mushroom.glb`, `flooded_building.glb`, `dock_pier.glb`, `scrap_pile.glb` |
| `build_enemies.py` | `goblin_grunt.glb`, `boss_scrap.glb`, `boss_alchemist.glb`, `boss_king.glb` |
| `build_weapons.py` | `weapon_melee.glb`, `weapon_ranged.glb` |
| `build_all.py` | Orquestrador geral + geração de `public/models/manifest.json` |
| `run_blender.mjs` | Localiza o Blender (`BLENDER_PATH`, `PATH`, pasta portátil `../tools/`, ou diretórios padrão) e executa `build_all.py` |

## Como executar

Gerar tudo:

```powershell
npm run models
```

Ou diretamente com o Blender:

```powershell
blender --background --factory-startup --python blender_scripts/build_all.py
```

Gerar apenas modelos específicos:

```powershell
blender --background --factory-startup --python blender_scripts/build_all.py -- player boss_king
```
