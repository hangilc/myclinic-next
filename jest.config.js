/** @type {import("jest").Config} */
export default {
  setupFiles: ["<rootDir>/jest.setup.cjs"],
  testMatch: [
    "<rootDir>/src/lib/rezept/**/*.test.ts",
    "<rootDir>/src/lib/denshi-shohou/**/*.test.ts",
    "<rootDir>/src/lib/onshi-result/**/*.test.ts",
    "<rootDir>/src/lib/server/**/*.test.ts",
    "<rootDir>/src/components/cashier/face-confirmed-window/__tests__/**/*.test.ts",
  ],
  extensionsToTreatAsEsm: [".ts"],
  transform: {
    "^.+\\.ts$": [
      "ts-jest",
      {
        useESM: true,
      },
    ],
  },
  moduleNameMapper: {
    "^(\\.{1,2}/.*)\\.js$": "$1",
    "^@/(.*)$": "<rootDir>/src/$1",
  },
};
