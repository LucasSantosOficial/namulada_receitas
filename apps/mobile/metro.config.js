// Metro configurado para monorepo: observa a raiz e resolve node_modules
// tanto do app quanto da raiz do workspace (necessário para @namulada/shared).
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Preserva os defaults do Expo e adiciona a raiz do workspace (necessário para
// resolver @namulada/shared e demais pacotes do monorepo).
config.watchFolders = [...(config.watchFolders ?? []), workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

module.exports = config;
