import ts from "typescript";
import { defineConfig } from "vitest/config";
export default defineConfig({
  esbuild: { keepNames: true },
  // Nest relies on decorator metadata, which esbuild does not emit.
  plugins: [
    {
      name: "nest-metadata",
      enforce: "pre",
      transform(source, id) {
        if (!id.endsWith(".ts") || id.includes("node_modules")) return;
        return ts.transpileModule(source, {
          compilerOptions: {
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2022,
            experimentalDecorators: true,
            emitDecoratorMetadata: true,
          },
        }).outputText;
      },
    },
  ],
  test: { hookTimeout: 30000 },
});
