module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.ts$': ['ts-jest', {
      tsconfig: {
        module: 'commonjs',
        types: ['jest', 'node'],
        emitDecoratorMetadata: true,
        strictPropertyInitialization: false,
        target: 'es2021',
        esModuleInterop: true,
        allowSyntheticDefaultImports: true,
      },
    }],
  },
  collectCoverageFrom: [
    '**/*.ts',
    '!**/*.interface.ts',
    '!**/*.type.ts',
    '!**/index.ts',
    '!**/main.ts',
    '!**/*.module.ts',
    '!**/migrations/**',
    '!**/node_modules/**',
  ],
  coverageDirectory: '../coverage',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
};
