import ts from '@typescript/typescript6';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

// Use the compiler API from the workspace's JS-compatible TypeScript distribution.
const config = ts.readConfigFile('tsconfig.json', ts.sys.readFile);
const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, process.cwd());
const program = ts.createProgram(['src/index.ts'], options);
const checker = program.getTypeChecker();
const entry = program.getSourceFile('src/index.ts');
const exports = checker.getExportsOfModule(checker.getSymbolAtLocation(entry));
const guidance = {
  NativeSelect: { element: "eld-select", action: "combobox" },
  Button: { example: '<Button variant="outline">Details</Button>', action: 'button' },
  CopyCommand: { element: 'eld-copy-command', example: '<CopyCommand command="bun add @elide/ui" />', action: 'button' },
  ElideLogo: { element: 'eld-logo', example: '<ElideLogo height={40} />' },
  CodeBlock: { element: 'eld-code-block', example: '<CodeBlock code="print(42)" lang="python" />' },
  Terminal: { element: 'eld-terminal' },
};
const index = [];
const records = new Map();
mkdirSync('dist/catalog', { recursive: true });
for (const symbol of exports) {
  const name = symbol.name;
  if (!/^[A-Z]/.test(name) || name.endsWith('Context')) continue;
  const type = checker.getTypeOfSymbolAtLocation(symbol, entry);
  const signature = type.getCallSignatures()[0];
  if (!signature) continue;
  const parameter = signature.getParameters()[0];
  const props = {};
  const required = [];
  if (parameter) {
    const shape = checker.getTypeOfSymbolAtLocation(parameter, entry).getNonNullableType();
    for (const prop of shape.getProperties()) {
      const optional = !!(prop.flags & ts.SymbolFlags.Optional);
      // Omit inherited optional DOM attributes. Keep explicit component overrides.
      if (optional && prop.declarations?.every(d => d.getSourceFile().fileName.includes('/@types/react/'))) continue;
      if (!optional) required.push(prop.name);
      props[prop.name] = {
        type: checker.typeToString(checker.getTypeOfSymbolAtLocation(prop, entry)),
        optional,
      };
    }
  }
  const story = 'src/stories/' + name + '.stories.tsx';
  const summary = { name, required, ...(existsSync(story) && { story }), ...guidance[name] };
  index.push(summary);
  const record = { ...summary, import: '@elide/ui', props };
  records.set(name, record);
  writeFileSync('dist/catalog/' + name + '.json', JSON.stringify(record, null, 2));
}
assert.ok(records.get('CopyCommand')?.required.includes('command'));
assert.match(records.get('Button').props.variant.type, /outline/);
assert.ok(records.get('Dialog').props.open);
assert.ok(!records.has('ButtonProps'));
writeFileSync('dist/components.json', JSON.stringify({
  version: 1,
  components: index.sort((a,b) => a.name.localeCompare(b.name, 'en')),
}, null, 2));
