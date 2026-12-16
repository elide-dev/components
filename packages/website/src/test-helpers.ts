import { fromBinary, toBinary } from "@bufbuild/protobuf";
import { expect } from "vitest";
import {
  componentSchemas, contractProps, expandProps, fromComponentJson, toComponentJson,
  type ComponentName, type HostBindings, type PortableProps,
} from "./proto";

export function roundTrip<K extends ComponentName>(
  name: K, props: PortableProps<NoInfer<K>>, bindings: HostBindings = {},
): PortableProps<K> {
  const schema = componentSchemas[name];
  const wire = contractProps<K>(name, props, bindings);
  const restored = expandProps<K>(name, fromBinary(schema, toBinary(schema, wire)), bindings);
  expect(restored).toStrictEqual(props);
  const json = toComponentJson<K>(name, props, bindings);
  expect(fromComponentJson<K>(name, json, bindings)).toStrictEqual(props);
  expect(fromComponentJson<K>(name, JSON.stringify(json), bindings)).toStrictEqual(props);
  return restored;
}
