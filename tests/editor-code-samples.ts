/** A sample with recognizable syntax for every language in the Editor's Schema. */
export const CODE_SAMPLES = {
  python: "def greet(name):\n    return f'hi {name}'",
  typescript: "const total: number = 1;",
  javascript: "function sum(a, b) { return a + b; }",
  go: 'func main() { fmt.Println("hi") }',
  html: '<a href="/x">link</a>',
  json: '{ "name": "ui", "version": 3, "private": true }',
  yaml: "name: ui\nversion: 3",
  markdown: "# Title\n\n- item",
  bash: 'if [ -n "$HOME" ]; then\n  echo ready\nfi',
  sql: "SELECT name FROM projects WHERE id = 1;",
  dockerfile: "FROM alpine\nEXPOSE 80",
  toml: '[project]\nname = "example"',
  diff: "@@ -1 +1 @@\n-old\n+new",
  css: ".item { color: red; }",
} as const;
