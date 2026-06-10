# Frontend Template

_with React TypeScript - for frontend operations at Mind Webs_

## Setting up the Repo

After clone from this template, in the new repo run these commands

### Initialise Git

```bash
git init
git add .
git commit -m "initial commit"
```

### Installation & Git hook

```bash
npm i
npx simple-git-hooks
npm run dev
```

## Optional Installs

Some of the libraries used in Mind Webs frontend projects are listed here. Pick the ones necessary for the project

```bash
npm i dayjs react-icons antd sass react-redux axios @tanstack/react-query react-router-dom
npm i -D typed-scss-modules
```

## To recreate this template

This template is created like this

```bash
git init
git commit -m "initial commit"
```

### `index.html`

- change title
- change favicon

### `tsconfig.json`

- `noUnusedLocals` & `noUnusedParameters` : false

### `package.json` - scripts

```json
  "prettier": "prettier --write src/** --ignore-unknown",
  // "lint": "eslint --quiet --ext .ts,.tsx .",
  "tsc-lint": "tsc --noEmit && eslint --cache --fix"
```

```bash
npm i -D prettier simple-git-hooks
```

### `.prettierrc`

```json
{
  "printWidth": 120,
  "tabWidth": 2,
  "useTabs": false,
  "semi": true,
  "singleQuote": false,
  "endOfLine": "auto"
}
```

package.json

```json
"simple-git-hooks": {
    "pre-commit": "npx lint-staged"
  },
  "lint-staged": {
    "*.{ts,tsx,js,jsx}": [
      "npm run tsc-lint"
    ],
    "*.{json,css,scss,md,ts,tsx,js,jsx}": [
      "prettier --write"
    ]
  }
```

```bash
npx simple-git-hooks
```

src/vite-env.d.ts

```typescript
interface ImportMetaEnv {
  readonly VITE_APP_API_URL: string;
  // more env variables...
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
```

.eslintrc.cjs

```js
  rules: {
    "@typescript-eslint/no-unused-vars": ["warn"],
    "@typescript-eslint/no-explicit-any": ["warn"],
  }
```

npm i -D vite-tsconfig-paths @types/node

tsconfig.json

```json
   "baseUrl": "src/",
```

vite.config.ts

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import viteTsconfigPaths from "vite-tsconfig-paths";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig({
  build: {
    outDir: "build",
    sourcemap: false,
  },
  server: {
    port: 4000,
  },
  plugins: [react(), viteTsconfigPaths()],
  resolve: {
    alias: {
      styles: path.resolve("src/styles"),
    },
  },
});
```

# installs

### `.gitignore`

.eslintcache
