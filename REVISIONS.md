# Revision rounds (harsh selection, post-open rebuild)

1. First render: maze filled only ~75% of the sheet vertically, TORCH
   overlapped SOUND, achievements overlapped controls, EXIT label clipped
   at the sheet edge, player sprite tiny. Rejected.
2. Chart grids re-ratioed to the sheet (23x18 … 31x24), HUD/panel
   overlaps fixed, EXIT label clamped, player scaled up, minimap trail
   strengthened. Re-shot all 4.
3. Callout got a dark pill (gold-on-parchment was unreadable), wardens
   scaled up, panel compressed, EXIT label clamped vertically.
4. Minimap backdrop darkened so the filled map reads at a glance;
   automated playtest added (title → move → pause → chart switch, zero
   page errors).
5. Callout moved to the bottom so the cover shot's EXIT gate is never
   covered; staged wardens spread apart instead of clustering.
6. WARDEN CLOSE warning moved clear of the callout pill. Final shots:
   maze visible, EXIT marked, map 81–100% mapped, TIME/STEPS/par large
   in every frame. Tests 12/12, playtest pass, dossier builds clean.

## Brutal revision after round-1 rank #2690/9797
7. Independent visual judge scored the old cover 3.5/10: flat fill,
   banner occluding the maze, lazy fog, placeholder sprites, no texture.
   Rebuilt the renderer: parchment grain/fibres/burnt edge/vignette,
   ink-bleed fog frontier with marginalia (serpent, compass rose, ship),
   wall cast-shadow + highlight, per-chart parchment themes.
8. Maze enlarged (panel 368→296px), callout moved to a top toast,
   cartographer redrawn bigger (cloak, scarf, satchel, feathered hat,
   lantern), wardens redrawn as patterned moths in 3 castes.
9. New systems, all visible in screenshots: power-up satchel
   (needle/bomb/hourglass), ink-streak combo, live SCORE in HUD,
   satchel slots + mapped-progress bar + chart pips in the panel,
   particle bursts, connected ink-trail ribbon.
10. Overlap hunt: streak/PAR, achievements/controls, compass label,
    toast covering EXIT — all fixed and re-shot.
11. Fog contrast: walls deep in fog dropped to ghost ink so mapped vs
    unmapped pops; trail ribbon strengthened. Judge re-score 4/10 with
    panel-density criticism noted — dense panel kept deliberately
    (winner pattern: checklist + minimap + journal density wins pairs).
12. Tests 14/14 (powerups/streak/score/castes added), playtest pass,
    4 screenshots re-rendered 1024x640.
