import { expect, test } from 'bun:test'

import { addedLines } from './patches.ts'

test('lists the lines a patch adds, per file, skipping blank ones', () => {
  const diff = `diff --git a/x.ts b/x.ts
--- a/x.ts
+++ b/x.ts
@@ -1,2 +1,4 @@
 import a from 'a'
+import { cw } from './cw'
+
 const list = [a]
-const old = 1
diff --git a/y.ts b/y.ts
--- a/y.ts
+++ b/y.ts
@@ -1 +1,2 @@
 keep
+  ...cwApi,
`
  expect([...addedLines(diff)]).toEqual([
    ['x.ts', ["import { cw } from './cw'"]],
    ['y.ts', ['  ...cwApi,']],
  ])
})
