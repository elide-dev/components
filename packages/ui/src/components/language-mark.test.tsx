import { fireEvent, render, screen } from "@testing-library/react"
import { expect, it } from "vitest"
import { jvmSourceNames } from "@elide-dev/code-core/source-path"
import { SourceNamesProvider } from "../lib/source-names"
import { LanguageMark } from "./language-mark"
import { SourcePath } from "./source-path"

it("marks a language with a monogram named by the language, and draws an unknown one as text", () => {
  render(<><LanguageMark language="kotlin" /><LanguageMark language="cobol" /></>)
  const mark = screen.getByRole("img", { name: "Kotlin" })
  expect(mark).toHaveTextContent("KT")
  expect(mark).toHaveAttribute("title", "Kotlin")
  expect(screen.getByText("cobol")).not.toHaveAttribute("role")
})

it("reads a JVM source as its type, keeping the path as its hint and what is copied", () => {
  const path = "src/main/java/com/acme/billing/Currency.java"
  const { container } = render(<SourcePath path={path} suffix=":66" />)
  const shown = container.querySelector<HTMLElement>("[data-path]")!
  expect(shown).toHaveTextContent("com.acme.billing.Currency:66")
  expect(shown).toHaveAttribute("title", path)
  getSelection()!.selectAllChildren(shown)
  const data = new Map<string, string>()
  fireEvent.copy(shown, { clipboardData: { setData: (type: string, value: string) => data.set(type, value) } })
  expect(data.get("text/plain")).toBe(path)
})

it("drops the extension of Python names, keeps JavaScript's, and marks two JVM names that read the same", () => {
  const paths = ["src/main/kotlin/a/Ledger.kt", "src/main/kotlin/a/Ledger.java"]
  const names = jvmSourceNames(paths)
  render(<SourceNamesProvider names={path => names.get(path)}>
    <SourcePath path="tests/test_ingest.py" />
    <SourcePath path="src/http/server.test.ts" />
    {paths.map(path => <SourcePath key={path} path={path} />)}
  </SourceNamesProvider>)
  expect(screen.getByText("test_ingest")).toBeInTheDocument()
  expect(screen.getByText("server.test.ts")).toBeInTheDocument()
  expect(screen.getAllByText("Ledger")).toHaveLength(2)
  expect(screen.getByRole("img", { name: "Kotlin" })).toBeInTheDocument()
  expect(screen.getByRole("img", { name: "Java" })).toBeInTheDocument()
})
