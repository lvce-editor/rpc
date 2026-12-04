import { defineConfig } from 'eslint/config'
import * as config from '@lvce-editor/eslint-config'

export default defineConfig([
  ...config.default,
  ...config.recommendedActions,
  ...config.recommendedNode,
  {
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/prefer-readonly-parameter-types': 'off',
      'n/no-unsupported-features/node-builtins': 'off',
      'jest/no-restricted-jest-methods': 'off',
      'n/no-missing-import': 'off',
      'no-restricted-syntax': 'off',
      'sonarjs/no-trivial-assertions': 'off',
      'unicorn/no-global-object-property-assignment': 'off',
      'unicorn/no-top-level-assignment-in-function': 'off',
      'unicorn/no-unnecessary-global-this': 'off',
      'unicorn/prefer-await': 'off',
      '@cspell/spellchecker': 'off',
    },
  },
  {
    rules: {
      'e18e/ban-dependencies': 'off',
    },
  },
  {
    files: ['packages/e2e/**/*.ts'],
    rules: {
      'e2e/no-imports': 'off',
    },
  },
  {
    // This package implements the RPC layer using the underlying IPC and JSON-RPC packages.
    files: ['packages/rpc/package.json'],
    rules: {
      'virtual-dom/no-restricted-dependencies': [
        'error',
        { restrictions: { '@lvce-editor/ipc': '^16.14.1', '@lvce-editor/json-rpc': '^8.9.2' } },
      ],
    },
  },
  {
    files: [
      'packages/rpc/src/parts/CreateRpc/CreateRpc.ts',
      'packages/rpc/src/parts/ElectronMessagePortRpcClient/ElectronMessagePortRpcClient.ts',
      'packages/rpc/src/parts/ElectronUtilityProcessRpcClient/ElectronUtilityProcessRpcClient.ts',
      'packages/rpc/src/parts/ElectronUtilityProcessRpcParent/ElectronUtilityProcessRpcParent.ts',
      'packages/rpc/src/parts/ElectronWebContentsRpcClient/ElectronWebContentsRpcClient.ts',
      'packages/rpc/src/parts/ElectronWindowRpcClient/ElectronWindowRpcClient.ts',
      'packages/rpc/src/parts/HandleMessage/HandleMessage.ts',
      'packages/rpc/src/parts/MessagePortRpcClient/MessagePortRpcClient.ts',
      'packages/rpc/src/parts/MessagePortRpcParent/MessagePortRpcParent.ts',
      'packages/rpc/src/parts/ModuleWorkerRpcParent/ModuleWorkerRpcParent.ts',
      'packages/rpc/src/parts/ModuleWorkerWithMessagePortRpcParent/ModuleWorkerWithMessagePortRpcParent.ts',
      'packages/rpc/src/parts/NodeForkedProcessRpcClient/NodeForkedProcessRpcClient.ts',
      'packages/rpc/src/parts/NodeForkedProcessRpcParent/NodeForkedProcessRpcParent.ts',
      'packages/rpc/src/parts/NodeWebSocketRpcClient/NodeWebSocketRpcClient.ts',
      'packages/rpc/src/parts/NodeWorkerRpcClient/NodeWorkerRpcClient.ts',
      'packages/rpc/src/parts/NodeWorkerRpcParent/NodeWorkerRpcParent.ts',
      'packages/rpc/src/parts/PlainMessagePortRpc/PlainMessagePortRpc.ts',
      'packages/rpc/src/parts/Rpc/Rpc.ts',
      'packages/rpc/src/parts/UtilityProcessRpcParent/UtilityProcessRpcParent.ts',
      'packages/rpc/src/parts/WebSocketRpcParent/WebSocketRpcParent.ts',
      'packages/rpc/src/parts/WebWorkerRpcClient/WebWorkerRpcClient.ts',
      'packages/rpc/src/parts/WebWorkerRpcClient2/WebWorkerRpcClient2.ts',
    ],
    rules: {
      'rpc/no-low-level-rpc-packages': ['error', { allow: ['@lvce-editor/ipc', '@lvce-editor/json-rpc'] }],
    },
  },
])
