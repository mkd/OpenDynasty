# OpenDynasty decisions

## 2026-12-13 · OD-001

- Canonical repository: [mkd/OpenDynasty](https://github.com/mkd/OpenDynasty). Keep the original local kickoff private. Commit each meaningful change and push verified work to the canonical remote. Never force-push over work that has appeared upstream.
- The player owns city locations, treaties and lasting political commitments. Standing priorities and explainable automation handle routine administration.
- Start with a human, one rival and the Winter Charter. Two starting sites contrast food abundance with control of a crossing. Test the ten-turn scenario as a design experiment before committing to match length, combat, research structure or eras.
- The selected art direction is **Living Antiquity**, the realistic harbor in golden light. This supersedes the earlier Painted Atlas selection. Use textured stone, natural planting, small legible silhouettes and warm directional light.
- For each visual family, show **three distinct alternatives** and wait for a choice before producing finished assets. This includes cities, houses, terrain, water, animals, trees, other plants and battalions. The three harbor studies remain candidates. Compare using the same camera. A selection of overall style does not finalize any asset family.
- TypeScript and Vite are the initial toolchain. The first fixed-angle study uses a WebGL 2 textured plane and a Canvas 2D fallback. The renderer is isolated in `src/surface.ts`. PixiJS was unavailable during the offline build. Reassess it when separate sprites and layered scenery arrive. The 3D study has its own WebGL geometry and no runtime library dependency.
- Keep the simulation independent of graphics and storage. Later work should provide seeded rules, deterministic commands, per-player visibility, testable AI, and versioned snapshots that retain random state and pending decisions. Local guest campaigns come first. Online games will need authoritative validation and idempotent commits.
- Self-hosting must include all game systems and creative sources. Original code is AGPL-3.0-only. Original creative material is CC BY-SA 4.0 to the extent rights apply. No paid advantages or mandatory managed services.

## Next review

Check the valley in real browsers, record pan performance, and select a direction for Reedhaven. Retain the three studies until the visual decision is documented. When developing the living map, establish separate stable terrain, roads, settlement pieces and player knowledge before layering exploration and movement on top.
