export interface Example {
  id: string;
  kind: string;
  title: string;
  lesson: string;
  source: string;
  registry: string;
}

const reg = (entries: Record<string, string>) =>
  JSON.stringify(Object.fromEntries(Object.entries(entries).map(([id, file]) => [id, { file }])), null, 2) + "\n";

/** First thing a visitor sees. One requirement is left unchecked on purpose. */
export const STARTER = {
  source: `task dashboard.filters {
  version 0.2

  intent {
    goal "Preserve unsaved filters when the user leaves the dashboard"
  }

  environment {
    runtime "node"
    framework "react"
    package_manager "yarn"
  }

  scope {
    allow "packages/dashboard/**"
    deny "packages/dashboard/tests/**"
  }

  constraints {
    forbid dependency.add
    preserve public_api
  }

  acceptance {
    require FILTERS-001 "Filters survive a page reload"
    require FILTERS-002 "Reset clears stored filters"
    require FILTERS-003 "Filters from another account never appear"
  }

  evidence {
    test FILTERS-001
    test FILTERS-002
    command "yarn typecheck"
  }
}
`,
  registry: reg({
    "FILTERS-001": "packages/dashboard/tests/filters.reload.test.ts",
    "FILTERS-002": "packages/dashboard/tests/filters.reset.test.ts",
  }),
};

export const EXAMPLES: Example[] = [
  {
    id: "bug-fix",
    kind: "Bug fix",
    title: "Invoice totals drift by a cent",
    lesson: "The failing case is the first requirement. The second stops a fix that only hides it.",
    source: `task billing.rounding {
  version 0.2

  intent {
    goal "Invoice totals equal the sum of their displayed lines"
    context "Totals are summed before rounding, lines are rounded first"
  }

  environment {
    runtime "node"
    language "typescript"
    package_manager "pnpm"
  }

  scope {
    allow "src/billing/**"
    deny "src/billing/**/*.test.ts"
  }

  constraints {
    forbid schema.change
    preserve public_api
    preserve tests
  }

  acceptance {
    require BILLING-001 "3 lines of 0.335 total 1.02, not 1.01"
    require BILLING-002 "Issued invoices keep their stored total"
  }

  evidence {
    test BILLING-001
    test BILLING-002
    command "pnpm test src/billing"
  }
}
`,
    registry: reg({ "BILLING-001": "src/billing/rounding.test.ts", "BILLING-002": "src/billing/issued.test.ts" }),
  },
  {
    id: "feature",
    kind: "Feature",
    title: "Product management page",
    lesson: "“Responsive” became a width in pixels, so a test can fail.",
    source: `task products.management {
  version 0.2

  intent {
    goal "Staff can find and edit products from one page"
  }

  environment {
    runtime "browser"
    framework "react"
    package_manager "npm"
  }

  scope {
    allow "src/products/**"
    allow "src/routes.tsx"
  }

  constraints {
    forbid dependency.add
    preserve public_api
  }

  acceptance {
    require PRODUCTS-001 "Filtering by category and stock updates the list and the URL"
    require PRODUCTS-002 "No horizontal scroll at 360 px wide"
    require PRODUCTS-003 "A failed save keeps the typed values on screen"
  }

  evidence {
    test PRODUCTS-001
    test PRODUCTS-002
    test PRODUCTS-003
    command "npm run typecheck"
  }
}
`,
    registry: reg({ "PRODUCTS-001": "e2e/products-filter.spec.ts", "PRODUCTS-002": "e2e/products-narrow.spec.ts", "PRODUCTS-003": "e2e/products-save.spec.ts" }),
  },
  {
    id: "refactor",
    kind: "Refactor",
    title: "Split an overgrown auth module",
    lesson: "A refactor is mostly things that must not change, so the constraints do the work.",
    source: `task auth.split {
  version 0.2

  intent {
    goal "Separate session handling from password handling"
  }

  environment {
    runtime "node"
    language "typescript"
    package_manager "npm"
  }

  scope {
    allow "src/auth/**"
  }

  constraints {
    forbid dependency.add
    forbid schema.change
    preserve public_api
    preserve behavior
    preserve tests
  }

  acceptance {
    require AUTH-001 "The existing auth suite passes unmodified"
    require AUTH-002 "No import cycle between session and password"
  }

  evidence {
    command AUTH-001 "npm test -- tests/auth"
    command AUTH-002 "npx madge --circular src/auth"
  }
}
`,
    registry: "{}\n",
  },
  {
    id: "api",
    kind: "API",
    title: "Cursor pagination for orders",
    lesson: "Old clients get a requirement of their own instead of a hopeful sentence.",
    source: `task orders.pagination {
  version 0.2

  intent {
    goal "GET /orders returns pages by cursor"
    context "Clients released before this change send no cursor"
  }

  environment {
    runtime "python"
    framework "fastapi"
    package_manager "uv"
  }

  scope {
    allow "app/orders/**"
    deny "migrations/**"
  }

  constraints {
    forbid schema.change
    preserve public_api
  }

  acceptance {
    require ORDERS-001 "Orders created between requests are never skipped or repeated"
    require ORDERS-002 "A request with no cursor returns the first 50 orders"
    require ORDERS-003 "An invalid cursor returns 400"
  }

  evidence {
    test ORDERS-001
    test ORDERS-002
    test ORDERS-003
    command "uv run mypy app"
  }
}
`,
    registry: reg({ "ORDERS-001": "tests/orders/test_stability.py", "ORDERS-002": "tests/orders/test_default.py", "ORDERS-003": "tests/orders/test_errors.py" }),
  },
  {
    id: "accessibility",
    kind: "Accessibility",
    title: "Keyboard support for the date picker",
    lesson: "Some things need a person. A manual check is evidence too, if it says what to do.",
    source: `task datepicker.keyboard {
  version 0.2

  intent {
    goal "The date picker can be used without a mouse"
  }

  environment {
    runtime "browser"
    framework "vue"
    package_manager "yarn"
  }

  scope {
    allow "src/components/date-picker/**"
  }

  constraints {
    forbid dependency.add
    preserve styles
  }

  acceptance {
    require PICKER-001 "Arrow keys move the focused day"
    require PICKER-002 "Escape closes the calendar and returns focus to the field"
    require PICKER-003 "A screen reader announces the full date"
  }

  evidence {
    test PICKER-001
    test PICKER-002
    manual PICKER-003 "In VoiceOver, move one day and listen for weekday, day, month and year"
  }
}
`,
    registry: reg({ "PICKER-001": "tests/picker/arrows.spec.ts", "PICKER-002": "tests/picker/escape.spec.ts" }),
  },
  {
    id: "greenfield",
    kind: "New system",
    title: "Webhook receiver from scratch",
    lesson: "With no code to preserve, the contract is almost entirely requirements.",
    source: `task webhooks.receiver {
  version 0.2

  intent {
    goal "Accept payment webhooks and hand each event over exactly once"
    context "The provider retries for 72 hours until it receives a 2xx"
  }

  environment {
    runtime "go"
    package_manager "go"
  }

  scope {
    allow "cmd/receiver/**"
    allow "internal/webhooks/**"
    deny "internal/webhooks/contract/**"
  }

  acceptance {
    require HOOKS-001 "A request with a bad signature returns 401 and stores nothing"
    require HOOKS-002 "The same event delivered 5 times is processed once"
    require HOOKS-003 "An event is on disk before the 200 is sent"
  }

  evidence {
    test HOOKS-001
    test HOOKS-002
    test HOOKS-003
    command "go vet ./..."
  }
}
`,
    registry: reg({
      "HOOKS-001": "internal/webhooks/contract/signature_test.go",
      "HOOKS-002": "internal/webhooks/contract/duplicate_test.go",
      "HOOKS-003": "internal/webhooks/contract/durability_test.go",
    }),
  },
];

export const SAMPLE_DIFF = `diff --git a/packages/dashboard/src/useFilters.ts b/packages/dashboard/src/useFilters.ts
--- a/packages/dashboard/src/useFilters.ts
+++ b/packages/dashboard/src/useFilters.ts
@@ -1,3 +1,4 @@
 import { useState } from "react";
+import localforage from "localforage";
diff --git a/packages/dashboard/package.json b/packages/dashboard/package.json
--- a/packages/dashboard/package.json
+++ b/packages/dashboard/package.json
@@ -10,5 +10,6 @@
   "dependencies": {
+    "localforage": "^1.10.0",
     "react": "^19.0.0"
diff --git a/packages/dashboard/tests/filters.reload.test.ts b/packages/dashboard/tests/filters.reload.test.ts
--- a/packages/dashboard/tests/filters.reload.test.ts
+++ b/packages/dashboard/tests/filters.reload.test.ts
@@ -4,3 +4,3 @@
-  expect(restored).toEqual(saved);
+  expect(restored).toBeDefined();
`;
