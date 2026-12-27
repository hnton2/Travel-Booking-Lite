import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("./src", import.meta.url));
function layer(file) {
  return path.relative(root, file).split(path.sep);
}
const boundaries = {
  meta: { schema: [] },
  create(context) {
    const [from, feature] = layer(context.filename);
    function check(node) {
      const source = node.source?.value;
      if (
        typeof source !== "string" ||
        !(source.startsWith(".") || source.startsWith("@/"))
      )
        return;
      const dest = source.startsWith("@/")
        ? path.resolve(root, source.slice(2))
        : path.resolve(path.dirname(context.filename), source);
      const [to, target, ...rest] = layer(dest);
      if (
        (from === "shared" && to !== "shared") ||
        (from === "features" &&
          to !== "shared" &&
          (to !== "features" || target !== feature)) ||
        (from !== "features" && to === "features" && rest.length)
      ) {
        context.report({
          node,
          message:
            "Respect app → feature public API → shared. Compose separate features in app.",
        });
      }
    }
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
    };
  },
};
import js from "@eslint/js";
import ts from "typescript-eslint";
export default ts.config(js.configs.recommended, ...ts.configs.recommended, {
  files: ["src/**/*.{ts,tsx}"],
  plugins: { local: { rules: { boundaries } } },
  rules: { "local/boundaries": "error" },
});
