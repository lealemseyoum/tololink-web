// Bundles the public type declarations into dist/index.d.ts. The public API (src/index.ts)
// only exposes the host contract, the plugin, the routes and the local host, whose types
// reference nothing but vue and vue-router, so the file stands alone (check-dist.mjs checks).
import { rollup } from "rollup";
import { dts } from "rollup-plugin-dts";

const bundle = await rollup({
  input: "src/index.ts",
  plugins: [
    dts({
      tsconfig: "tsconfig.json",
      compilerOptions: { noEmit: false, declaration: true, emitDeclarationOnly: true, noEmitOnError: false },
    }),
  ],
  external: (id) => /^(vue|vue-router|reka-ui|@lucide\/vue|vue-sonner)(\/|$)/.test(id) || id.endsWith(".css"),
});
await bundle.write({ file: "dist/index.d.ts", format: "es" });
await bundle.close();
console.log("dist/index.d.ts written");
