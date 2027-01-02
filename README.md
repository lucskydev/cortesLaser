# Cortes a laser

Programas que rodam no navegador, sem servidor, e funcionam sem internet depois da primeira visita:

- **Gerar** (`gerar/`, novo, em teste): monta caixas de MDF de 3 mm pelas medidas e entrega as peças separadas. Vai substituir o gerador de caixas.
- **Desenhar** (`desenhar/`, novo, em teste): cria formas, linhas e textos e coloca figuras SVG sobre as peças.
- **Cortar** (`cortar/`, novo, em teste): importa SVG, define a operação de cada linha, organiza a chapa e executa na **Creality Falcon A1**. Vai substituir o gerenciador.
- **Gerenciador de cortes** (`laser/`): importa qualquer SVG, organiza as peças na mesa, simula, faz o contorno de conferência, grava, preenche e corta na **Creality Falcon A1** pelo cabo USB.
- **Gerador de caixas** (`caixas/`): gera SVG de caixas de MDF de 3 mm, com visualização 3D. O botão **Enviar para o laser** coloca as peças na mesa do gerenciador.

Eles são independentes: dá para usar um sem o outro.

## Instalar
1. Em **Settings → Pages** do repositório, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`.
2. Abra `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/` no Google Chrome.
3. Entre em cada programa e clique no botão de instalar, na barra de endereço. Isso cria o ícone.

Uma versão nova é baixada em segundo plano e só entra depois de fechar todas as janelas dos dois programas.

**Linux:** seu usuário precisa ter acesso à porta USB: `sudo usermod -aG dialout $USER`, e reinicie o computador.
**Windows:** deve funcionar no Chrome ou no Edge, mas ainda não foi testado. Feche o Falcon Design Space antes.

## Gerar (novo, em teste)
- Mesmas caixas do gerador atual, com peças separadas e na medida exata. Chapa, aproveitamento e kerf ficam no Cortar.
- **Enviar para o Cortar** leva as peças para a chapa, com o kerf ligado. Nunca liga o laser.
- **Salvar caixa** guarda as medidas em um arquivo `.caixa`, para gerar de novo. **Baixar SVG** sai sem kerf: ao importar no Cortar, ligue **Compensar o kerf**.

## Desenhar (novo, em teste)
- **Ferramentas:** linha por pontos, retângulo (com cantos arredondados), elipse, polígono e texto. Shift faz quadrado, círculo ou linha reta; Alt solta do alinhamento.
- **Textos:** sem serifa, com serifa, manuscrita, estêncil e traço único. Entram como preenchimento, e o de traço único como gravação. Continuam editáveis no arquivo `.desenho`. As licenças estão em `comum/fontes/LICENCAS.txt`.
- **Inserir SVG:** com uma peça selecionada, a figura entra no centro dela e é reduzida para caber. Textos não convertidos ganham uma das fontes do programa.
- **Organizar:** alinhar, girar, espelhar, agrupar, e **Desmontar**, que separa as linhas de uma figura.
- **Enviar para o Cortar:** o que está sobre uma peça anda junto com ela. No Cortar, **Arquivo → Editar no Desenhar** traz o desenho de volta; ao reenviar, cada peça é corrigida no lugar, com as cópias.

## Cortar (novo, em teste)
| No SVG | O que faz |
| --- | --- |
| Contorno vermelho | Corta |
| Contorno azul | Grava a linha |
| Interior preto, ou sem cor definida | Preenche |
| Contorno preto sem interior, ou outra cor | Corta, com aviso |

- **Operação:** em **Peças**, os botões Cortar, Gravar e Preencher mudam a peça inteira. Em **Linhas** (tecla L), mudam só as linhas selecionadas.
- **Chapa:** tamanho livre, 380 × 300 mm no início, apoiada no canto inferior esquerdo. Nada fora da área da máquina (381 × 305 mm) é executado.
- **Arrumar na chapa:** distribui as peças sozinho, girando de 90 em 90 graus, com a folga escolhida. Com peças selecionadas, arruma só elas em volta das outras. Furos não recebem peças, porque o miolo cai.
- **Linha comum:** bordas iguais encostadas são cortadas uma vez só. Ao arrastar, elas se atraem (Alt solta); no arranjo, marque **Linha comum**. Primeiro saem os furos, depois as linhas divididas e por último o contorno. O contorno das peças unidas fica sem kerf; furos e rasgos continuam compensados.
- **Material:** lista com espessura, kerf, velocidade, potência e passadas. Mudanças valem só no trabalho até clicar em **Guardar no material**.
- **Kerf:** ligue **Compensar o kerf** por peça. Deixe desligado se o SVG já vier compensado, como o do gerador de caixas. Linhas que se tocam ou abertas não são compensadas, e há aviso.
- **Testes** (fim do painel): corte, kerf, gravação e preenchimento, para descobrir os valores de um material em um retalho. Ajuste a faixa, arraste o teste para o lugar, contorne e execute; depois clique na melhor opção e guarde no material. O trabalho aberto volta ao sair. Faça o corte antes do kerf.
- **Arquivos:** o `.cortes` deste programa é diferente do usado pelo gerenciador antigo; um não abre o do outro.
- Não use os dois ao mesmo tempo: só um consegue abrir a porta da cortadora.

## Gerenciador de cortes
| No SVG | O que faz | MDF 3 mm (padrão) |
| --- | --- | --- |
| Contorno vermelho (`#ff0000`) | Corta | 400 mm/min, 95% |
| Contorno azul (`#0000ff`) | Grava a linha | 4000 mm/min, 60% |
| Interior preto (`#000000`) | Preenche | 4000 mm/min, 60%, 0,13 mm entre linhas |

Outras cores não são executadas e geram aviso. Textos precisam virar caminho antes (no Inkscape, **Caminho → Objeto para caminho**).

Os valores valem para uma Falcon A1 de 10 W. Teste em retalho antes de usar em outra máquina ou material. Há dois arquivos de teste em `exemplos/`.

### Colocar uma figura sobre uma peça
1. Com a peça na mesa, importe o SVG da figura. Ela entra num espaço livre.
2. Com a figura selecionada, ligue **Permitir redimensionar**. Os cantos mudam o tamanho por inteiro; os lados distorcem. Também dá para digitar a largura e a altura.
3. Selecione a figura e a peça e use **Centralizar**, ou arraste a figura.
4. Use **Juntar** para que as duas andem como uma só. **Separar** desfaz.

O programa avisa se a gravação passar da borda. Evite redimensionar peças de caixa: os encaixes são feitos para MDF de 3 mm.

### Salvar o projeto
No menu **Projeto**, use **Salvar** (Ctrl+S) e **Abrir** (Ctrl+O). O arquivo `.cortes` guarda as peças, posições, tamanhos, gravações juntadas e os ajustes de velocidade e potência. Também dá para abrir arrastando o arquivo para a mesa. O histórico do Desfazer, a régua e a conferência do contorno não são salvos.

### Medir
Botão **Medir** ou tecla **M**: clique em dois pontos, que grudam em cantos, linhas e centros. **Shift** mantém a medida reta e **Esc** sai. A régua nunca é enviada para a cortadora.

### Segurança
- **Nunca deixe a máquina sozinha** e mantenha o botão de emergência ao alcance.
- O botão PARAR depende do USB. Se o cabo soltar ou a página fechar, a placa pode continuar com até 127 movimentos que já recebeu: use o botão de emergência da cortadora.
- O programa confere cada comando antes de enviar, recusa posições fora da mesa de 381 × 305 mm, não começa com a tampa aberta e pausa se ela abrir durante o trabalho.

O programa é oferecido sem garantia (veja a licença).

## Gerador de caixas
- **Caixas basculantes**: dobradiça lateral (estilo MakerCase) e dobradiça traseira (estilo IntegratedHingeBox do boxes.py).
- **Caixa fechada**: formato cubo e formato cunha (rampa).
- **Caixa angular**: cantos facetados com número de paredes configurável (estilo AngledBox do boxes.py), sem tampa, com tampa angular ou com aro e furo.
- Divisórias internas, largura dos dentes, medidas internas ou externas, chapa de 380 × 300 mm (pode ser ultrapassada) e três modos de corte (peças separadas, agrupado, linha comum).

### Kerf (largura do corte do laser)
O campo vem preenchido com **0,05 mm**, o valor medido na Falcon A1 em MDF de 3 mm, e pode ser alterado. Com 0, nada é compensado. Para medir o seu:
1. Clique em **Baixar teste de kerf** e corte o arquivo no mesmo MDF (vermelho = corte, azul = marcação).
2. Encaixe cada pecinha no furo de mesmo número. O número que entrar firme, sem folga e sem forçar, é o seu kerf.

A compensação vale só no modo **Peças separadas** e na caixa angular: nos modos com linha comum, um único corte serve a duas peças. O gerenciador não compensa de novo.

## Para quem for alterar
- Rode `./versao.sh` antes de cada commit que mude os programas. Sem isso, quem já instalou não recebe a mudança.
- `testes/falcon-simulada.js` simula a cortadora no navegador; `testes/quadrados-referencia.gcode` é o G-code do Falcon Design Space usado como referência.
- `comum/` tem a base dos novos programas (Gerar, Desenhar e Cortar), usada por `gerar/`, `desenhar/` e `cortar/`. O gerenciador e o gerador atuais não a usam.
- Os testes dessa base ficam em `http://localhost:8000/testes/base-comum.html`; os das telas, em `testes/gerar-tela.js`, `testes/desenhar-tela.js` e `testes/cortar-tela.js`.
- Para testar no computador: `python3 -m http.server`, e abra `http://localhost:8000/`.

## Créditos e licença
A dobradiça traseira é um port para JavaScript da lógica do `IntegratedHingeBox` e das arestas `ChestHinge`, e a caixa angular é um port da `AngledBox`, ambas do projeto
[boxes.py](https://github.com/florianfesti/boxes) (Florian Festi), licenciado sob **GPLv3**.
Por isso este projeto também é distribuído sob a **GNU GPL v3** (arquivo `LICENSE`).

O 3D usa o [Three.js](https://threejs.org) r128 (licença MIT, em `vendor/three-LICENSE.txt`). Creality e Falcon são marcas de seus donos; este projeto não tem ligação com a Creality.
