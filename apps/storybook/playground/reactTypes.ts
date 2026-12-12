import react from "../node_modules/@types/react/index.d.ts?raw";
import jsx from "../node_modules/@types/react/jsx-runtime.d.ts?raw";

export async function reactTypesLoader() {
  return [["@types/react/index.d.ts", react], ["@types/react/jsx-runtime.d.ts", jsx]];
}
