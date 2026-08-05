import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
    baseDirectory: __dirname,
});

const eslintConfig = [
    // 1. 全局忽略配置
    {
        ignores: [
            ".next/",
            "node_modules/",
            "dist/",
            "build/",
            "out/",
            "coverage/",
            "jest.config.cjs",
            "jest.setup.js"
        ],
    },

    // 2. 扩展 Next.js 核心配置
    ...compat.extends("next/core-web-vitals", "next/typescript"),

    // 3. 自定义规则集
    {
        files: ["**/*.ts", "**/*.tsx", "**/*.js", "**/*.jsx"],
        rules: {
            "no-unused-vars": "off",
            "@typescript-eslint/no-unused-vars": [
                "warn",
                {
                    argsIgnorePattern: "^_",
                    varsIgnorePattern: "^_",
                    caughtErrorsIgnorePattern: "^_",
                },
            ],
            "@typescript-eslint/no-explicit-any": "error",
        },
    },

    // 4. 针对 Next.js 自动生成文件的规则例外
    {
        files: ["next-env.d.ts"],
        rules: {
            "@typescript-eslint/triple-slash-reference": "off",
        },
    },
];

export default eslintConfig;
