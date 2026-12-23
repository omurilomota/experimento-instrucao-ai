# Contributing

SpecLab is an open-source research project. The most useful contribution is a clear task and evidence that others can inspect.

## Good first contributions

- A real task with a repository revision, expected behavior and a concrete check.
- A failing parser or validator case, with its input and expected diagnostic.
- A documentation correction or an example that makes a rule clearer.
- A benchmark run, including model, harness, format, tokens and outcome. Failures count too.

## Keep claims grounded

Do not invent test references, repository paths or benchmark results. The pilot's aggregate results are in `vision.md`; original run logs were not supplied. The examples in `examples/` are editorial transcriptions, not recovered prompts.

## Development

```sh
npm install
npm run dev
npm run build
npx esbuild tests/core.test.ts --bundle --platform=node --format=esm --outfile=.cache/core.test.mjs
node --test .cache/core.test.mjs
```

The language core lives in `src/core`. The browser and CLI must use it, not separate validators. If you change a rule, add a test and update the documentation.
