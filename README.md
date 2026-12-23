# Elevador Alva–Vésper

**[Entrar no elevador](https://henrique-o.github.io/elevador-alva-vesper/)**, de preferência com som.

Um site que é uma descida. Você entra num elevador a 4.200 metros de altura, em Alva, uma cidade que flutua, e rola a página até Vésper, uma cidade acesa a 3.800 metros de profundidade. No caminho a luz some, a água fecha e as letras vão ficando mais estreitas e pesadas. No fim há uma escolha.

É um projeto de fã, no clima da trilogia BioShock. O mundo é original: cidades, nomes, história, desenhos e música foram feitos para este site e não usam nada dos jogos.

## Abrir

O jeito mais rápido é o [link acima](https://henrique-o.github.io/elevador-alva-vesper/). Para ter o site no computador, baixe o `dist/index.html` e dê dois cliques. É um arquivo só, com tudo dentro, e funciona sem internet.

Para mexer no código (Node 20.19 ou mais novo):

```sh
npm install
npm run dev      # http://localhost:5190
npm run build    # gera dist/index.html de novo
```

Cada envio para a `main` atualiza o site no ar (`.github/workflows/pages.yml`). Em outra hospedagem, basta subir o `dist/index.html`.

## Onde fica cada coisa

| Para mudar | Arquivo |
| --- | --- |
| Textos | `index.html` |
| Cores, tamanho das letras, celular | `src/estilo.css` |
| Caminho da câmera e altura de cada parada | `src/jornada.js` |
| Música e sons | `src/ui/som.js` |
| Mostrador de andares e porta | `src/ui/mostrador.js`, `src/ui/porta.js` |
| Alva | `src/world/alva.js` |
| Nuvens | `src/world/clouds.js` |
| Mar, quiosque do Térreo, cabine e cabo | `src/world/mar.js` |
| Subsolos e corais | `src/world/recife.js` |
| Peixes, águas-vivas e baleia | `src/world/bichos.js` |
| Vésper | `src/world/vesper.js` |
| Luz, brilho e acabamento da imagem | `src/world/pipeline.js` |

Não há arquivo de imagem nem de áudio: o navegador desenha e toca tudo na hora.

## Se a máquina não acompanhar

O site baixa a resolução sozinho quando os quadros atrasam. Para aliviar mais, diminua `msaa` e `volMax` na criação do `Pipeline`, em `src/main.js`.

Quem pede menos movimento no sistema recebe a descida sem balanço de câmera e sem a viagem longa de volta. Sem WebGL, o texto e a história continuam inteiros sobre um fundo em degradê.

## Créditos

[Three.js](https://threejs.org) (MIT). Fontes Science Gothic e Sorts Mill Goudy (SIL Open Font License).
