#!/bin/sh
# Calcula a versão a partir do conteúdo dos arquivos. Rode antes de cada commit que mude os programas.
cd "$(dirname "$0")" || exit 1
v=$(cat index.html laser/index.html caixas/index.html desenhar/index.html desenhar/app.js desenhar/app.webmanifest comum/fontes/*.json gerar/index.html gerar/*.js gerar/app.webmanifest cortar/index.html cortar/app.js comum/*.js cortar/app.webmanifest laser/app.webmanifest caixas/app.webmanifest vendor/three.min.js icones/* | sha256sum | cut -c1-12)
sed -i "s/^const VERSAO='[^']*'/const VERSAO='$v'/" sw.js && echo "Versão $v"
