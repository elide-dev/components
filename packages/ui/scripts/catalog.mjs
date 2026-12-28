import ts from '@typescript/typescript6';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { componentRegistry, componentSchemas, elementSchemas } from '../dist/contracts/index.js';

mkdirSync('dist/catalog', { recursive: true });
function writeRecord(record) {
  writeFileSync('dist/catalog/' + record.name + '.json', JSON.stringify(record, null, 2));
}

// The manifest includes properties such as lines and cast with no HTML attribute.
const manifest = JSON.parse(readFileSync(new URL(import.meta.resolve('@elide-dev/elements/custom-elements.json')), 'utf8'));
const elements = {};
for (const declaration of manifest.modules.flatMap(module => module.declarations)) {
  if (!declaration.customElement) continue;
  const { tagName, members } = declaration;
  const schema = elementSchemas[tagName];
  assert.ok(schema, `${tagName} has no Protobuf contract`);
  const fields = members.filter(member => member.kind === 'field' && (!member.privacy || member.privacy === 'public'));
  assert.deepEqual(schema.fields.map(field => field.localName).sort(), fields.map(field => field.name).sort(),
    `${schema.typeName} and the Custom Elements Manifest disagree on ${tagName} properties`);
  assert.equal(componentRegistry.getMessage(schema.typeName), schema);
  elements[tagName] = schema.typeName;
  const props = Object.fromEntries(fields.map(({ name, type, attribute }) => [name, {
    type: type.text, attribute: attribute ?? null, field: schema.field[name].name, optional: true,
  }]));
  writeRecord({ name: tagName, typeName: schema.typeName, props });
}
assert.deepEqual(Object.keys(elements).sort(), Object.keys(elementSchemas).sort(), 'Element registry differs from the manifest');

// Use the compiler API from the workspace's JS-compatible TypeScript distribution.
const config = ts.readConfigFile('tsconfig.json', ts.sys.readFile);
const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, process.cwd());
const program = ts.createProgram(['src/index.ts'], options);
const checker = program.getTypeChecker();
const entry = program.getSourceFile('src/index.ts');
const exports = checker.getExportsOfModule(checker.getSymbolAtLocation(entry));
const guidance = {
  DocsCatalogSearch: { element: "eld-docs-catalog-search" },
  DocsCatalogSwitcher: { element: "eld-docs-catalog-switcher" },
  BuildAttachments: { element: "eld-build-attachments" },
  BuildReportPreview: { element: "eld-build-report-preview" },
  NativeImageMetadata: { element: "eld-native-image-metadata" },
  JvmArtifactDetails: { element: "eld-jvm-artifact-details" },
  JvmModuleDescriptor: { element: "eld-jvm-module-descriptor" },
  ApiMember: { element: "eld-api-member" },
  ApiSignature: { element: "eld-api-signature" },
  ApiKindGlyph: { element: "eld-api-kind-glyph" },
  NullnessBadge: { element: "eld-nullness-badge" },
  AnnotationBadge: { element: "eld-annotation-badge" },
  SummaryNumber: { element: "eld-summary-number" },
  NumberCard: { element: "eld-number-card" },
  NativeSelect: { element: "eld-select", action: "combobox" },
  Button: { example: '<Button variant="outline">Details</Button>', action: 'button' },
  CopyCommand: { element: 'eld-copy-command', example: '<CopyCommand command="bun add @elide-dev/components" />', action: 'button' },
  CodeBlock: { element: 'eld-code-block', example: '<CodeBlock code="print(42)" lang="python" />' },
  Terminal: { element: 'eld-terminal' },
};
const index = [];
const records = new Map();
// Do not silently classify a new component option as host-only.
const local = new Set(['style', 'ref', 'actionsRef', 'inputRef', 'handle', 'container', 'anchor', 'collisionBoundary']);
for (const symbol of exports) {
  const name = symbol.name;
  if (!/^[A-Z]/.test(name) || name.endsWith('Context')) continue;
  const type = checker.getTypeOfSymbolAtLocation(symbol, entry);
  const signature = type.getCallSignatures()[0];
  if (!signature) continue;
  const schema = componentSchemas[name];
  assert.ok(schema, `${name} has no Protobuf contract`);
  // Compound plots nest their shared props in the wire format only.
  assert.equal(componentRegistry.getMessage(schema.typeName), schema);
  const portable = new Map(schema.fields.flatMap(field => field.message === componentSchemas.Chart
    ? field.message.fields.map(item => [item.localName, field.name + '.' + item.name])
    : [[field.localName, field.name]]));
  const parameter = signature.getParameters()[0];
  const props = {};
  const required = [];
  if (parameter) {
    const shape = checker.getTypeOfSymbolAtLocation(parameter, entry).getNonNullableType();
    for (const prop of shape.getProperties()) {
      const optional = !!(prop.flags & ts.SymbolFlags.Optional);
      // Include inherited props when the contract exposes them, e.g. className and children.
      if (optional && !portable.has(prop.name) && !local.has(prop.name) &&
          prop.declarations?.every(d => d.getSourceFile().fileName.includes('/@types/react/'))) continue;
      if (!optional) required.push(prop.name);
      props[prop.name] = {
        type: checker.typeToString(checker.getTypeOfSymbolAtLocation(prop, entry)),
        optional,
        field: portable.get(prop.name),
      };
    }
  }
  for (const key of portable.keys()) assert.ok(Object.hasOwn(props, key), `${schema.typeName} exposes unknown prop ${name}.${key}`);
  for (const key of required) assert.ok(portable.has(key), `${schema.typeName} omits required prop ${name}.${key}`);
  const hostOnly = Object.keys(props).filter(key => !portable.has(key)).sort();
  for (const key of hostOnly) {
    if (name === 'Select' && key === 'onItemHighlighted') continue;
    // A copy report is a host callback wherever a copy button is passed through.
    if (key === 'onCopyAction') continue;
    // Summaries link out through the host's own addresses, which only the host can compute.
    if (key === 'href' && (name === 'AnalysisFindings' || name === 'TestReport')) continue;
    if (key === 'groupHref' && (name === 'TestGrid' || name === 'TestReport')) continue;
    if (key === 'testHref' && name === 'TestReport') continue;
    // Further detail sections are the host's own content, such as a trace view.
    if (key === 'sections' && name === 'TestDetail') continue;
    // A hover card's words come from the locale unless the host gives them.
    if (name === 'HoverCardLayer' && key === 'labels') continue;
    // What stands beside a row's value is the host's own content, such as a change indicator.
    if (name === 'BarChart' && key === 'details') continue;
    // Functions cannot cross the wire. Contract renderers use the default number presentation.
    if ((name === 'BarChart' || name === 'BenchmarkComparison') && key === 'format') continue;
    assert.ok(local.has(key), `${name}.${key} needs a wire field or a host-only declaration`);
  }
  const story = 'src/stories/' + name + '.stories.tsx';
  const summary = { name, typeName: schema.typeName, required, ...(existsSync(story) && { story }), ...guidance[name] };
  index.push(summary);
  const record = { ...summary, import: '@elide-dev/components', props, hostOnly };
  records.set(name, record);
  writeRecord(record);
}
const registered = Object.keys(componentSchemas).filter(name => name !== 'Chart' && !Object.hasOwn(elements, name));
assert.deepEqual(registered.sort(), [...records.keys()].sort(), 'Component registry differs from the UI catalog');
assert.ok(records.get('CopyCommand')?.required.includes('command'));
assert.match(records.get('Button').props.variant.type, /outline/);
assert.ok(records.get('Dialog').props.open);
assert.ok(!records.has('ButtonProps'));
writeFileSync('dist/components.json', JSON.stringify({
  version: 1,
  elements,
  components: index.sort((a,b) => a.name.localeCompare(b.name, 'en')),
}, null, 2));
