import type { Meta, StoryObj } from "@storybook/react-vite";
import { BuildAttachments, JvmArtifactDetails, NativeImageMetadata } from "../components/doclet";

const meta = {
  title: "Software Engineering/Docs/JVM artifact details", component: JvmArtifactDetails,
  args: {
    name: "runtime-kit.jar", format: "jar", bytecode: "Java 21 · 65.0", multiRelease: true, releases: [21, 25],
    modules: [{ name: "example.runtime", version: "2.0", requires: ["java.base", "java.logging"], exports: ["example.runtime"] }],
  },
} satisfies Meta<typeof JvmArtifactDetails>;
export default meta;
export const Build: StoryObj<typeof meta> = {
  render: args => <div className="mx-auto grid max-w-2xl gap-3">
    <JvmArtifactDetails {...args} />
    <NativeImageMetadata name="reachability-metadata.json" entries={[
      { category: "Reflection", name: "example.runtime.BuildPlan", href: "#BuildPlan", details: '{"allPublicMethods":true}' },
      { category: "Resources", name: "runtime/config.json", details: '{"glob":"runtime/config.json"}' },
    ]} />
    <BuildAttachments attachments={[
      { kind: "JUnit", name: "runtime.xml.zip", file: "#tests", summary: { Passed: "118", Failed: "0" } },
      { kind: "Native Image", name: "report.zip", file: "#report",
        report: { title: "Build report", src: "about:blank", previewLabel: "Preview example frame", openLabel: "Open example frame" } },
    ]} />
  </div>,
};
