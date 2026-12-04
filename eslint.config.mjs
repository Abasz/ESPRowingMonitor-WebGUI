// @ts-check
import eslint from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";
import angular from "angular-eslint";
import prettierConfig from "eslint-config-prettier";
import importX from "eslint-plugin-import-x";
import perfectionist from "eslint-plugin-perfectionist";
import preferArrow from "eslint-plugin-prefer-arrow";
import prettier from "eslint-plugin-prettier";
import rxjsAngular from "eslint-plugin-rxjs-angular-x";
import rxjs from "eslint-plugin-rxjs-x";
import unicorn from "eslint-plugin-unicorn";
import unusedImports from "eslint-plugin-unused-imports";

export default defineConfig([
    {
        ignores: ["projects/**/*", "dist/**/*", "out-tsc/**/*", ".angular/**/*", "node_modules/**/*", "*.js"],
    },
    {
        files: ["**/*.mjs"],
        extends: [eslint.configs.recommended],
    },
    {
        files: ["**/*.ts"],
        extends: [eslint.configs.recommended, tseslint.configs.recommended, angular.configs.tsRecommended],
        processor: angular.processInlineTemplates,
        languageOptions: {
            parserOptions: {
                project: [
                    "./tsconfig.app.json",
                    "./tsconfig.spec.json",
                    "./tools/tsconfig.build.json",
                    "./tools/tsconfig.spec.json",
                ],
            },
        },
        plugins: {
            prettier: prettier,
            unicorn: unicorn,
            perfectionist: perfectionist,
            rxjs: rxjs,
            "rxjs-angular": rxjsAngular,
            "unused-imports": unusedImports,
            "prefer-arrow": /** @type {import("eslint").ESLint.Plugin} */ (preferArrow),
            "import-x": importX,
        },
        rules: {
            // Angular-specific rules
            "@angular-eslint/prefer-service-decorator": "error",
            "@angular-eslint/consistent-component-styles": "error",
            "@angular-eslint/prefer-on-push-component-change-detection": [
                "error",
                {
                    allowExplicitOnPush: false,
                },
            ],
            "@angular-eslint/component-class-suffix": [
                "error",
                {
                    suffixes: ["Component"],
                },
            ],
            "@angular-eslint/component-selector": [
                "error",
                {
                    type: "element",
                    prefix: ["ngx", "test", "app", "dnd"],
                    style: "kebab-case",
                },
            ],
            "@angular-eslint/directive-class-suffix": [
                "error",
                {
                    suffixes: ["Directive"],
                },
            ],
            "@angular-eslint/directive-selector": [
                "error",
                {
                    type: "attribute",
                    prefix: ["ngx", "test", "app", "dnd"],
                    style: "camelCase",
                },
            ],
            "@angular-eslint/no-forward-ref": "error",
            "@angular-eslint/no-queries-metadata-property": "error",
            "@angular-eslint/prefer-output-readonly": "error",
            "@angular-eslint/use-component-view-encapsulation": "error",
            "@angular-eslint/no-pipe-impure": "error",
            "@angular-eslint/prefer-signals": "error",
            "@angular-eslint/no-uncalled-signals": "error",
            "@angular-eslint/prefer-output-emitter-ref": "error",
            "@angular-eslint/prefer-signal-model": "error",
            "@angular-eslint/no-implicit-take-until-destroyed": "error",
            "@angular-eslint/computed-must-return": "error",
            "@angular-eslint/reactive-context-must-read-signal": "error",
            "@angular-eslint/inject-at-top": "error",
            "@angular-eslint/no-experimental": "error",
            "@angular-eslint/sort-lifecycle-methods": "error",
            "@angular-eslint/use-lifecycle-interface": "error",

            // TypeScript rules
            "@typescript-eslint/no-unused-expressions": [
                "error",
                {
                    allowShortCircuit: true,
                    allowTernary: true,
                },
            ],
            // groups only, no alphabetical sorting; injected dependencies are matched on their
            // initializer so they stay above every other member regardless of accessibility
            "perfectionist/sort-classes": [
                "error",
                {
                    type: "unsorted",
                    ignoreCallbackDependenciesPatterns: ["computed", "effect", "toSignal"],
                    groups: [
                        "index-signature",
                        "injected-dependency",
                        "public-static-property",
                        "protected-static-property",
                        "private-static-property",
                        "public-property",
                        "protected-property",
                        "private-property",
                        "constructor",
                        "public-method",
                        "protected-method",
                        "private-method",
                    ],
                    customGroups: [
                        {
                            groupName: "injected-dependency",
                            selector: "property",
                            elementValuePattern: "^inject[<(].*",
                        },
                    ],
                },
            ],
            "@typescript-eslint/naming-convention": [
                "error",
                {
                    selector: "enumMember",
                    format: ["PascalCase"],
                    filter: {
                        regex: "_",
                        match: false,
                    },
                },
                {
                    selector: "variable",
                    types: ["boolean"],
                    format: ["PascalCase"],
                    prefix: ["is", "should", "has", "can", "did", "will"],
                },
            ],
            "@typescript-eslint/no-inferrable-types": [
                "error",
                {
                    ignoreParameters: true,
                    ignoreProperties: true,
                },
            ],
            "@typescript-eslint/array-type": [
                "error",
                {
                    default: "generic",
                },
            ],
            "@typescript-eslint/consistent-type-definitions": "error",
            "@typescript-eslint/explicit-member-accessibility": [
                "error",
                {
                    accessibility: "no-public",
                },
            ],
            "@typescript-eslint/explicit-function-return-type": [
                "error",
                {
                    allowExpressions: false,
                    allowTypedFunctionExpressions: false,
                    allowHigherOrderFunctions: false,
                    allowDirectConstAssertionInArrowFunctions: false,
                    allowConciseArrowFunctionExpressionsStartingWithVoid: true,
                },
            ],
            "@typescript-eslint/no-empty-function": "error",
            "@typescript-eslint/dot-notation": "off",
            "@typescript-eslint/no-unused-vars": "off",
            "@typescript-eslint/no-deprecated": "warn",
            "@typescript-eslint/restrict-plus-operands": "error",
            "@typescript-eslint/no-base-to-string": "error",

            // Unused imports
            "unused-imports/no-unused-imports": "error",
            "unused-imports/no-unused-vars": [
                "warn",
                {
                    vars: "all",
                    varsIgnorePattern: "^_",
                    args: "after-used",
                    argsIgnorePattern: "^_",
                },
            ],

            // TypeScript typedef rules
            "@typescript-eslint/typedef": [
                "error",
                {
                    arrayDestructuring: true,
                    arrowParameter: true,
                    memberVariableDeclaration: true,
                    objectDestructuring: true,
                    parameter: true,
                    propertyDeclaration: true,
                    variableDeclarationIgnoreFunction: true,
                },
            ],

            // Unicorn rules
            "unicorn/filename-case": "error",
            "unicorn/no-unused-properties": "error",

            // Prefer arrow functions
            "prefer-arrow/prefer-arrow-functions": [
                "error",
                {
                    disallowPrototype: false,
                    singleReturnOnly: false,
                    classPropertiesAllowed: false,
                    allowStandaloneDeclarations: true,
                },
            ],

            // Import rules
            "import-x/no-unresolved": "off",
            "import-x/first": ["error"],
            "import-x/order": [
                "error",
                {
                    "newlines-between": "always",
                    alphabetize: {
                        order: "asc",
                    },
                },
            ],
            "import-x/no-duplicates": "error",
            "import-x/newline-after-import": "error",
            "import-x/no-unassigned-import": "error",

            // RxJS rules
            "rxjs/ban-observables": "error",
            "rxjs/ban-operators": "error",
            "rxjs/no-create": "error",
            "rxjs/no-internal": "error",
            "rxjs/no-exposed-subjects": [
                "error",
                {
                    allowProtected: true,
                },
            ],
            "rxjs/no-nested-subscribe": "error",
            "rxjs/no-subject-unsubscribe": "error",
            "rxjs/no-unsafe-takeuntil": [
                "error",
                {
                    allow: [
                        "defaultIfEmpty",
                        "endWith",
                        "every",
                        "finalize",
                        "finally",
                        "isEmpty",
                        "last",
                        "max",
                        "min",
                        "publish",
                        "publishBehavior",
                        "publishLast",
                        "publishReplay",
                        "reduce",
                        "share",
                        "shareReplay",
                        "skipLast",
                        "takeLast",
                        "throwIfEmpty",
                        "toArray",
                    ],
                },
            ],

            // RxJS Angular rules
            "rxjs-angular/prefer-takeuntil": [
                "warn",
                {
                    alias: ["takeUntilDestroyed"],
                    checkComplete: true,
                },
            ],

            // Core JavaScript/TypeScript rules
            "capitalized-comments": [
                "error",
                "never",
                {
                    line: {
                        ignoreConsecutiveComments: true,
                        ignorePattern: "TODO",
                    },
                    block: {
                        ignorePattern: ".*",
                    },
                },
            ],
            eqeqeq: ["error", "always"],
            complexity: [
                "error",
                {
                    max: 20,
                },
            ],
            "default-case": "error",
            "prefer-arrow-callback": [
                "error",
                {
                    allowNamedFunctions: true,
                },
            ],
            "max-classes-per-file": ["error", 1],
            "max-lines": ["error", 1500],
            "no-underscore-dangle": [
                "error",
                {
                    allow: ["_getHostElement"],
                    allowAfterThis: true,
                },
            ],
            "no-duplicate-imports": "error",
            "no-empty": "error",
            "no-unused-vars": "off",
            "no-template-curly-in-string": "error",
            "padding-line-between-statements": [
                "error",
                {
                    blankLine: "always",
                    prev: "*",
                    next: "return",
                },
            ],
            "sort-imports": [
                "error",
                {
                    ignoreDeclarationSort: true,
                    allowSeparatedGroups: true,
                    ignoreCase: true,
                },
            ],
            "sort-vars": "error",
            "spaced-comment": "error",
            yoda: "error",

            // Prettier rules (must be last)
            "prettier/prettier": [
                "error",
                {
                    endOfLine: "auto",
                },
            ],
        },
    },
    {
        files: ["src/common/**/*.ts", "src/app/dashboard/dashboard-layouts.ts"],
        ignores: ["**/*.spec.ts", "**/*.test.helpers.ts"],
        rules: {
            "@typescript-eslint/no-restricted-imports": [
                "error",
                {
                    patterns: [
                        {
                            group: ["**/dashboard-tile-definitions"],
                            allowTypeImports: true,
                            message:
                                "The tile registry imports every tile component and chart.js; eagerly loaded code takes layouts from dashboard-layouts.ts.",
                        },
                        {
                            group: ["**/app/dialogs/**"],
                            allowTypeImports: true,
                            message:
                                "A static dialog import puts the dialog and its Material modules in the initial bundle; load it with import() where it opens.",
                        },
                    ],
                },
            ],
        },
    },
    {
        files: ["**/*.html"],
        extends: [angular.configs.templateRecommended],
        rules: {
            "@angular-eslint/template/no-autofocus": "error",
            "@angular-eslint/template/banana-in-box": "error",
            "@angular-eslint/template/button-has-type": "error",
            "@angular-eslint/template/prefer-self-closing-tags": "error",
            "@angular-eslint/template/prefer-template-literal": "error",
            "@angular-eslint/template/prefer-static-string-properties": "error",
            "@angular-eslint/template/prefer-at-empty": "error",
            "@angular-eslint/template/prefer-at-else": "error",
            "@angular-eslint/template/prefer-contextual-for-variables": "error",
            "@angular-eslint/template/prefer-class-binding": "error",
            "@angular-eslint/template/prefer-style-binding": "error",
            "@angular-eslint/template/no-empty-control-flow": "error",
            "@angular-eslint/template/no-duplicate-attributes": "error",
            "@angular-eslint/template/require-switch-default": "error",
            "@angular-eslint/template/alt-text": "error",
            "@angular-eslint/template/click-events-have-key-events": "error",
            "@angular-eslint/template/interactive-supports-focus": "error",
            "@angular-eslint/template/elements-content": "error",
            "@angular-eslint/template/label-has-associated-control": "error",
            "@angular-eslint/template/valid-aria": "error",
            "@angular-eslint/template/role-has-required-aria": "error",
            "@angular-eslint/template/table-scope": "error",
            "@angular-eslint/template/no-positive-tabindex": "error",
            "@angular-eslint/template/mouse-events-have-key-events": "error",
            "@angular-eslint/template/no-distracting-elements": "error",
            "@angular-eslint/template/no-non-null-assertion": "error",
            "@angular-eslint/template/no-inline-styles": [
                "error",
                {
                    allowBindToStyle: true,
                },
            ],
        },
    },
    prettierConfig,
]);
