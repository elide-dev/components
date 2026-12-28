/** Public shadow parts, shared with the custom elements manifest. */
export const parts = {
  badge: 'badge',
  body: 'body',
  button: 'button',
  control: 'control',
  frame: 'frame',
  glyph: 'glyph',
  input: 'input',
  member: 'member',
  results: 'results',
  signature: 'signature',
} as const;

export const elementParts = {
  'eld-docs-catalog-search': [parts.frame, parts.input, parts.results],
  'eld-docs-catalog-switcher': [parts.frame],
  'eld-build-attachments': [parts.frame],
  'eld-build-report-preview': [parts.frame],
  'eld-native-image-metadata': [parts.frame],
  'eld-jvm-artifact-details': [parts.frame],
  'eld-jvm-module-descriptor': [parts.frame],
  'eld-api-member': [parts.frame, parts.member, parts.signature, parts.badge],
  'eld-api-signature': [parts.frame, parts.signature],
  'eld-api-kind-glyph': [parts.frame, parts.glyph],
  'eld-nullness-badge': [parts.frame, parts.badge],
  'eld-annotation-badge': [parts.frame, parts.badge],
  'eld-summary-number': [parts.frame, parts.body],
  'eld-number-card': [parts.frame, parts.body],
  'eld-select': [parts.control],
  'eld-playback': [parts.frame, parts.body],
  'eld-terminal': [parts.frame, parts.body],
  'eld-code-block': [parts.frame, parts.body],
  'eld-copy-command': [parts.frame, parts.button],
} as const;

export type ElementTag = keyof typeof elementParts;
export type ElementPart<T extends ElementTag> = (typeof elementParts)[T][number];

/** Syntax classes with built-in rules in the code block shadow root. */
export { css as codeTokenClasses, type CssClass as CodeTokenClass } from './code-block-classes.js';
