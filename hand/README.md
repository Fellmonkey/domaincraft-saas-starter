# Hand-written layer

Generated code is never committed here. After every `generate`, the scripts
copy this directory tree over the generated output (`overlay` step):

```
hand/
  backend/
    csharp/     → out/backend/    (service partials, Jobs.cs, webhook controller)
    go/         → out/backend/    (ported hand layer: hooks, jobs, webhook hook)
  frontend/
    react/      → out/frontend/   (the Vite app; generated hooks/types stay untouched)
    vue/        → out/frontend/   (absent — vue-rest generated layer only, no hand screens yet)
```

Rules that keep regeneration safe:

- Only files the bridges scaffold with `overwrite: false` (service
  partials, `Jobs.cs`, `CustomController.cs`) plus wholly new files belong
  here. Never copy a generated `*.g.cs` file into `hand/` — edits to
  generated code are lost on the next run by design.
- The overlay copies **over** generated output and never deletes, so a
  hand file wins over a same-path generated file only where a bridge
  scaffolds it once. Path collisions are intentional and visible in the
  script log (`overlay: ...` lines).
- Frontend apps live entirely under `hand/frontend/<stack>/src` and import
  the generated data layer; their `package.json` is hand-owned and never
  regenerated (the generated `frontend/package.json` is only the library
  manifest).
