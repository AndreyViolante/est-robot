# EST-LAB

[![Versão](https://img.shields.io/github/v/release/AndreyViolante/est-robot?label=vers%C3%A3o)](https://github.com/AndreyViolante/est-robot/releases/latest)
[![Testes](https://github.com/AndreyViolante/est-robot/actions/workflows/testes.yml/badge.svg)](https://github.com/AndreyViolante/est-robot/actions/workflows/testes.yml)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.23692767.svg)](https://doi.org/10.5281/zenodo.23692767)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)](LICENSE)

Programe o robô educacional **Dr. Luck EST** em Python, direto do **VS Code**, sem a IDE
proprietária. Pensado para aulas de robótica: os comandos são em português.

Criado por **Andrey Violante**, para uso pedagógico. Conheça: [andreyviolante.github.io/est-robot](https://andreyviolante.github.io/est-robot/)

O EST-LAB se chamava EST-ROBOT até a versão 0.1.4 (o endereço continua o mesmo). É um projeto
independente, sem relação com o fabricante do robô.

**Quer ver antes de instalar?** O exemplo roda no simulador, no navegador:
[andreyviolante.github.io/est-robot/simulador](https://andreyviolante.github.io/est-robot/simulador/)

**Sem instalar nada:** abra [andreyviolante.github.io/est-robot/programar](https://andreyviolante.github.io/est-robot/programar/)
no Chrome ou no Edge (Windows, Mac, Linux ou Chromebook). Dá para escrever em Python ou montar o
programa com blocos, vendo ao lado o Python que os blocos geram; **Trazer da aba Python** faz o caminho de
volta e transforma o programa escrito em blocos (o que ainda não tem bloco vira um bloco cinza "Python",
com a linha como está, e o programa continua fazendo o mesmo). A página compila no próprio
navegador, com os mesmos arquivos do projeto, mostra os erros em português, simula o robô, confere as
portas e envia o programa pelo cabo USB (o envio pelo navegador ainda não foi testado no robô). O editor de
Python sugere os comandos enquanto o aluno escreve (Enter escolhe, Ctrl+Espaço abre a lista) e, com o robô no
USB, a Conexão mostra a bateria de 0 a 4 e avisa quando está fraca. O mesmo
arquivo `.py` funciona no VS Code. Depois da primeira visita, a página funciona sem internet naquele
navegador, e **Arquivo → Copiar link do programa** gera um link com o programa dentro (quem abre já vê o
programa no simulador, nos blocos se ele foi feito em blocos e no desafio que estava aberto; nada fica guardado
em servidor). **Arquivo → Versões do programa** mostra as versões do programa
guardadas no navegador (a cada simulação ou envio, no Ctrl+S, antes de abrir outro programa e a cada 5
minutos enquanto o aluno escreve; ficam as últimas 30) e deixa voltar para qualquer uma. **Arquivo → Levar tudo
para outro computador** baixa um `.json` com o programa, os blocos, as versões e o progresso do simulador (desafios, Minha
pista, Minha arena OBR); **Trazer tudo de outro computador** continua dele lá. O simulador aberto sozinho tem os
mesmos botões no menu **Opções**. O menu **Exibir** tem a **Tela cheia** (o Python ou os blocos ocupam a tela) e o
**Modo projetor** (tudo maior, para a turma ver de longe).

**No celular e no tablet Android** (Chrome), a mesma página:
- **📲 Instalar** põe a página na tela inicial, como um aplicativo, e ela abre sem internet;
- quem abre pela primeira vez começa nos **blocos**; na aba Python, uma **barra de programação** acima do
  teclado tem os símbolos difíceis de achar (`:` `( )` `'` `==` e o recuo de 4 espaços) e os comandos mais
  usados: tocar em `if` escreve `if luz_refletida(1) < 50:` com a condição selecionada, pronta para trocar;
- **Enviar por Bluetooth**, com o robô pareado no aparelho (senha 1234). A página faz o que a IDE faz pelo
  Bluetooth (se apresenta ao robô e manda os mesmos pacotes do USB), mas **ainda não foi testado no robô**;
  a tarefa **Testar o Bluetooth do robô** confere pelo computador, só com perguntas;
- no simulador, dois dedos aproximam a pista.

```python
from robo import *

with repetir(4):            # desenha um quadrado
    andar_cm(30)
    virar_direita(90)
```

```python
from robo import *

with para_sempre():         # seguidor de linha proporcional com dois sensores
    erro = luz_refletida(1) - luz_refletida(2)
    correcao = erro * 0.4
    motores(25 + correcao, 25 - correcao)
```

O projeto tem um compilador próprio, que transforma o programa no bytecode que o robô executa, e
um cliente USB que grava e executa o programa no robô. O compilador foi construído por engenharia
reversa e é testado comparando, byte a byte, a saída dele com programas compilados pela IDE oficial.

## Para professores

| | |
|---|---|
| [INSTALAR.md](INSTALAR.md) | instalação passo a passo (Python, VS Code, `instalar.bat`, teste do robô) |
| [docs/guia-do-professor.md](docs/guia-do-professor.md) | roteiro de 8 aulas, com objetivos, desafios e erros comuns |
| [docs/guia-obr.md](docs/guia-obr.md) | para equipes da OBR: como organizar, testar e ajustar o programa da prova prática |
| [docs/cola-do-aluno.pdf](docs/cola-do-aluno.pdf) | todos os comandos numa folha frente e verso, para imprimir ([texto](docs/cola-do-aluno.md)) |
| [docs/tutorial-para-ia.md](docs/tutorial-para-ia.md) | para anexar numa conversa com uma IA (ChatGPT, Claude, Gemini): ensina a IA a escrever programas do EST-LAB sem inventar comandos |

## Uso

Funciona no **Windows**, com Python 3.10+ ou com o pacote que já traz o Python, e VS Code (veja o
[INSTALAR.md](INSTALAR.md)).

**Computador da escola que não deixa instalar programas?** Use o pacote para Windows com o Python
dentro: [baixe o `est-robot-windows.zip`](https://github.com/AndreyViolante/est-robot/releases/latest/download/est-robot-windows.zip) (o link baixa direto o arquivo certo),
clique com o botão direito → **Extrair Tudo** e, na pasta extraída, dê dois cliques em **Abrir o EST-LAB**:
o VS Code abre já com o `meu_programa.py`. A pasta tem só o que o aluno usa (`meu_programa.py`,
`calibracao.py`, `exemplos`, um `LEIA-ME.txt`); o resto, e o Python, fica na pasta `sistema`, que o VS Code
esconde. Não instala o Python e não precisa de administrador nem de internet. Para receber as novidades, use **Terminal → Executar Tarefa… → Atualizar o projeto**: ela
baixa a versão nova do GitHub e não mexe no `calibracao.py`, no `meu_programa.py` nem nos programas
dos alunos.

1. Abra esta pasta no VS Code.
2. Abra o [meu_programa.py](meu_programa.py) e aperte **`Ctrl+Shift+B`**: se o robô acender a luz,
   apitar e escrever "Funcionou!", o computador está conversando com a controladora.
3. Apague as linhas do teste e escreva o seu programa embaixo do `from robo import *` (ou crie outro
   arquivo `.py` começando com essa linha). **`Ctrl+Shift+B`** compila, grava e já executa no robô.

> **Atenção:** o robô começa a se mexer logo depois do envio. Deixe-o no chão ou segure-o.

Se o programa tiver um erro, nada é enviado e aparece uma explicação em português com a linha:

```
ERRO na linha 3 de quadrado.py:
    andr(rotacoes=2)
  não conheço "andr". Você quis dizer "andar"?
```

Antes de enviar, o EST-LAB também avisa (sem impedir o envio) o que quase sempre é engano: uma variável
criada e nunca usada, um `while True:` que repete sem nenhuma espera e sem ler nenhum sensor, e um motor
que fica ligado quando o programa termina. Cada aviso diz a linha e como arrumar:

```
AVISO na linha 3 de quadrado.py:
    motores(30, 30)
  os motores B e C ficam ligados quando o programa termina: nada desliga eles depois.
  Como arrumar: ponha parar() no fim do programa (ou depois do laço que usa os motores).
```

Depois de compilar, ele mostra quanto do espaço do robô o programa usa: o tamanho do programa (até
258.570 bytes, o máximo que o envio pelo USB consegue mandar: 255 pedaços de 1014 bytes) e a memória das
variáveis e dos blocos (até 55.295 bytes, onde começa a área de textos do robô). São os limites do
formato do programa ([docs/formato.md](docs/formato.md)); a memória de verdade da controladora ainda não
foi medida.

Para conferir se o computador fala com o robô: **Terminal → Executar Tarefa → Testar conexão com o
robô** (ele apita, acende a luz e escreve "Funcionou!").

Para gravar sem o robô sair andando (por exemplo, numa prova, em que ele precisa estar na posição
de largada): **Terminal → Executar Tarefa → Gravar no robô sem executar**. O programa fica na pasta
**vscode** do robô e é iniciado pelo menu dele.

Pelo terminal:

```bash
python enviar.py meu_programa.py
python enviar.py meu_programa.py --so-gravar
```

### Programas gravados no robô e bateria

Cada envio grava o programa na pasta **vscode** do robô, e ela vai enchendo. Para ver e apagar:
**Terminal → Executar Tarefa → Programas no robô**. Aparecem a bateria e a lista de programas; para
apagar um, digite o número dele e confirme com `s`. Arquivos de outras pastas (gravados pela IDE EST)
só são apagados se você digitar o caminho completo, como aparece na lista. Apagar não tem volta.

**Terminal → Executar Tarefa → Bateria do robô** mostra só a bateria, de 0 a 4 tracinhos, como na IDE.
Com 0 ou 1 tracinho, carregue o robô: bateria fraca deixa os motores fracos e os sensores lendo errado,
e o programa parece estar com defeito sem estar. Pelo terminal: `python ferramentas/programas_no_robo.py`
(também aceita `--listar`, `--bateria`, `--apagar nome`, `--rodar nome`, `--baixar nome` e `--copiar`),
com a IDE EST fechada.

- **Rodar programa do robô**: escolhe um programa já gravado e manda o robô rodar, sem enviar de novo (na
  lista do "Programas no robô", `r 3` roda o número 3).
- **Baixar programa do robô**: copia um programa gravado no robô para a pasta `do_robo` do computador (na
  lista, `b 3`). Serve para guardar o programa que funcionou na pista, inclusive um feito na IDE EST, e o
  simulador abre o `.dbf` baixado: `python simular.py do_robo/nome.dbf`.
- **Copiar programa para outro robô**: grava um programa da pasta `do_robo` no robô ligado agora (para
  passar o mesmo programa para os robôs da turma).

Listar, ler a bateria e baixar já foram conferidos no robô (o programa baixado é igual ao enviado).
Apagar, rodar e copiar usam os mesmos comandos que a IDE manda, mas **ainda não foram testados no robô**.

### Programas da IDE EST (.est) em Python

**Terminal → Executar Tarefa → Abrir programa da IDE (.est)** abre a janela para escolher um projeto
feito na IDE EST e escreve o mesmo programa em Python, com os comandos do EST-LAB, na pasta `da_ide`. Os
Meus Blocos viram funções do Python. Depois é só simular ou mandar para o robô como qualquer programa. Na
página de programar, **Arquivo → Abrir .py ou .est** faz o mesmo no navegador.

O EST-LAB confere a tradução: se o Python compila para os mesmos bytes que a IDE manda para o robô, ela
é **exata**; quando algum bloco ficou diferente (uma conta só com números, um bloco ainda sem comando), ele
avisa o que mudou e deixa um comentário no programa. Pelo terminal: `python importar_est.py projeto.est`.

O caminho de volta também existe: **Terminal → Executar Tarefa → Salvar para a IDE EST (.est)** grava o
programa aberto no formato da IDE, na pasta `para_ide`, para abrir na IDE EST (na página de programar, o
menu **Arquivo → Salvar para a IDE EST**). Os blocos, os fios e as variáveis vão iguais, e o EST-LAB confere que o `.est` lido de
volta dá os mesmos bytes. As partes ao mesmo tempo (`ao_mesmo_tempo`, `ajustes`) só vão para a IDE quando são a
última coisa do programa. Pelo terminal: `python exportar_est.py programa.py`.

### Pedir ajuda

**Terminal → Executar Tarefa → Diagnóstico (para pedir ajuda)** junta num texto curto a versão do
projeto, o Python, o robô (firmware, bateria, portas, programas gravados) e o `calibracao.py`, e já
copia: é só colar no WhatsApp junto com o que aconteceu. Não vai nada pessoal (nem nome do computador,
nem usuário, nem pastas).

### Simulador (sem o robô)

**Terminal → Executar Tarefa → Simular no computador** abre o programa no navegador, numa pista
vista de cima. O simulador executa os mesmos bytes que iriam para o robô: dá para ver o caminho
(rastro), a linha do programa que está rodando, os sensores, os motores, as variáveis, a tela, a luz
e o som. Funciona sem internet e sem instalar nada. O exemplo do projeto está na
[demonstração online](https://andreyviolante.github.io/est-robot/simulador/).

- Pistas: chão quadriculado, oval, quadrado com cantos de 90°, curvas de 90° com uma falha na
  linha, e uma arena com uma caixa.
- Arraste o robô para escolher a largada; a bolinha azul na frente gira o robô. A caixa da arena
  também pode ser arrastada.
- Na aba **Medidas** ficam a roda, a distância entre as rodas, o sensor de cada porta e a posição dele. O
  padrão do site tem dois sensores de cor (S1 e S2, um de cada lado da linha), nada na porta 3 e o ultrassom
  na porta 4; na porta 3 dá para pôr um giroscópio ou um terceiro sensor de cor. Os desafios têm solução
  conferida com esse robô de dois sensores; o 14 e o 15 trazem o próprio robô, com giroscópio na porta 3. Pelo VS Code, as portas com preto no `calibracao.py` viram
  sensores de cor; meça o seu robô e ajuste.

```bash
python simular.py meu_programa.py
```

O simulador também tem pistas de prova: cruzamentos com quadrado verde (na cor o verde dá 3; na luz
refletida fica perto do preto) e um seguidor com uma caixa em cima da linha. A caixa "Sensores imperfeitos, como no
robô real" faz a luz variar como num sensor de verdade. Em "Minha pista" dá para desenhar a sua pista com
linhas, quadrados verdes e caixas (fica guardada no navegador). O botão "Próxima linha" executa o
programa linha por linha, e clicar no número de uma linha põe um ponto de parada. A trilha de desafios
traz 15 desafios, do "andar 30 cm" ao "percurso completo da OBR" (cruzamentos, verde, obstáculo, volta
rápida, faixa vermelha de chegada e beco sem saída no caminho), com verificação automática; cada um
cumprido destrava o próximo. O 14 e o 15, com giroscópio, abrem depois do 2: o robô deles derrapa nas
viradas e, no 15, o giroscópio desvia 2° por segundo (com "Sensores imperfeitos, como no robô real", todo giroscópio desvia um
pouco). Depois do 13 vem o **Desafio surpresa**, como o da OBR: uma arena sorteada e
uma tarefa a mais sorteada junto (dois bips no gap, parar 2 s no gap, luz vermelha no desvio, luz roxa ou
parar 3 s no verde, três bips no beco, FIM na tela ou três notas na chegada), conferida automaticamente; o
mesmo número de arena dá a mesma tarefa para a turma toda. Os botões da controladora aparecem na tela do robô simulado quando o
programa usa `botao_apertado()`.

Na coluna da direita, as abas **Programa**, **Sensores**, **Variáveis** e **Medidas** mostram uma coisa de
cada vez. A aba **Sensores** tem as leituras de agora e o gráfico de cada sensor enquanto o robô anda: a luz
refletida dos sensores de cor (0 a 100) num gráfico e a distância do ultrassom (em cm) em outro, nos últimos
5, 10 ou 30 segundos ou desde o começo. Passando o mouse (ou usando as setas do teclado no gráfico) aparecem
os valores de cada sensor naquele instante: bom para ver o seguidor oscilando e escolher o limite entre o
preto e o branco.

**Arena da OBR.** "Imprimir os ladrilhos" abre as folhas A4 de qualquer arena da OBR em tamanho real (cada
ladrilho de 30 cm em 4 folhas, com o mapa de montagem), para montar no laboratório a pista do simulador.
Duas arenas prontas, a "Arena OBR sorteada" (uma arena nova a cada "Sortear outra"; o
número dela repete a mesma arena em qualquer computador, para a turma correr na mesma) e a "Minha arena OBR"
montam o percurso com linha da prova prática
com ladrilhos de 30 cm, como no manual da OBR 2026: curvas, gap, obstáculo, interseções com e sem verde,
beco sem saída, checkpoints e a faixa vermelha de chegada. O cartão **Rodada da OBR** conta os pontos
como a súmula (ladrilhos por tentativa, perigos, chegada menos 5 por falha), marca a falha de progresso
(perdeu a linha, ficou 10 s sem sair do lugar, pegou o caminho errado), devolve o robô ao último
checkpoint e recomeça o programa, com a rodada de 5 minutos. Para montar a sua: escolha "Minha arena
OBR", aperte **Montar o percurso** e clique nos quadrados um depois do outro; a página confere se os
verdes de cada interseção batem com o caminho. Rampa, gangorra, lombada, passagem e sala de resgate não
dá para simular visto de cima.

O robô de verdade escorrega, a bateria muda a velocidade e a luz da sala muda os sensores: o
simulador serve para testar a lógica, mas confira no robô.

## Ajustando ao seu robô: calibracao.py

As medidas do robô ficam no [calibracao.py](calibracao.py), e todos os programas da pasta usam esses
números sozinhos. Os valores que vêm nele foram medidos num robô EST: com eles, `andar_cm(30)` anda
30 cm e `virar_direita(90)` vira 90°. Meça uma vez por robô:

- `MOTOR_ESQUERDO`, `MOTOR_DIREITO` e `INVERTIDO` (True se o robô andar de ré quando deveria ir para frente).
- `RODA_CM` acerta o `andar_cm`: se `andar_cm(30)` andar menos que 30 cm, diminua.
- `ENTRE_RODAS_CM` acerta o `virar_direita(90)`: se o robô virar a mais, diminua; se virar a menos, aumente.
- `PAUSA` é o tempo parado depois de cada movimento que freia. Sem ela, o robô emenda um movimento no
  outro e as viradas saem erradas; `0` desliga.
- `PRETO` e `BRANCO`: a luz refletida de cada sensor no preto e no branco. Para ver os números,
  **Terminal → Executar Tarefa → Ver sensores na tela do robô** (a controladora não manda as leituras
  pelo USB: elas aparecem na tela dela). Nos programas, `limite(1)` dá o meio entre o preto e o
  branco do sensor 1: `if luz_refletida(1) < limite(1):`.

Um programa pode mudar algum valor só para ele com `configurar(roda_cm=5.6)`, por exemplo.

Antes de enviar, o programa confere o robô e avisa:
- se a IDE EST estiver aberta, porque ela conversa com o robô ao mesmo tempo e pode atrapalhar;
- se o programa usar uma porta em que o robô não tem nada ligado, por exemplo um sensor na porta 4
  ou o motor A. O robô informa pelo USB o que está ligado em cada porta;
- se o sensor ligado na porta for de outro tipo, por exemplo `distancia(4)` com um sensor de cor na
  porta 4 (sensores trocados de porta).

## Comandos

| Movimento | |
|---|---|
| `andar(rotacoes=2)`, `andar(segundos=1)`, `andar(graus=360)` | anda para frente (`potencia=50` por padrão) |
| `re(rotacoes=1)` | anda de ré |
| `andar_cm(20)` | anda 20 cm |
| `virar_direita(90)`, `virar_esquerda(90)` | vira o robô no lugar, em graus |
| `girar_direita(rotacoes=0.5)`, `girar_esquerda(...)` | gira as rodas em sentidos opostos |
| `motores(esq, dir)` | liga os dois motores e deixa ligados (aceita valores de sensor) |
| `mover(30, 10, rotacoes=1)` | cada roda com uma potência, por rotações, graus ou segundos (o "Mover Tanque" da IDE) |
| `parar()` | desliga os motores |
| `motor('A', 50, graus=180)`, `ligar_motor('A', 50)`, `desligar_motor('A')` | um motor sozinho (garra, braço) |

| Sensores (dão valores que entram em contas: `+ - * /`) | |
|---|---|
| `luz_refletida(porta)` | luz refletida, de 0 (escuro) a 100 (claro) |
| `cor_vista(porta)` | número da cor (`PRETO`, `AZUL`, `VERDE`, `AMARELO`, `VERMELHO`, `BRANCO`, `MARROM`) |
| `distancia(porta)` | sensor ultrassônico, em centímetros |
| `tocado(porta)` | sensor de toque: 1 apertado, 0 solto |

| Esperar | |
|---|---|
| `esperar(1.5)` | segundos |
| `esperar_toque(porta)` | até apertar o sensor de toque |
| `esperar_distancia(porta, '<', 20)` | até a distância passar do valor |
| `esperar_luz(porta, '<', 30)`, `esperar_cor(porta, VERDE)` | até o sensor de cor ver |

| Repetir e decidir | |
|---|---|
| `if luz_refletida(1) < 50:` / `elif ...:` / `else:` | decide pelo sensor, com o `if` normal do Python (vale `and`, `or` e `not`) |
| `while distancia(4) > 15:` / `while True:` | repete enquanto a condição valer / para sempre |
| `for _ in range(4):` | repete 4 vezes (vira o "repetir" do robô) |
| `with para_sempre():` / `with repetir(4):` | repete o que está dentro |
| `with repetir_ate(lambda: distancia(4) < 20):` | repete até a condição acontecer |
| `with repetir_ate_luz(1, '<', 30):`, `with repetir_ate_cor(1, PRETO):` | repete até o sensor de cor ver |
| `with se(distancia(4) < 20):` | faz se a comparação for verdadeira |
| `with se_ver_cor(1, PRETO):`, `with se_luz(1, '<', 30):` | decide pelo sensor de cor |
| `with se_tocado(4):`, `with se_distancia(4, '<', 20):` | decide pelo toque / ultrassom |
| `with senao():` | logo depois de um `with se...`: o que fazer no caso contrário |

| Tela, som, luz e variáveis | |
|---|---|
| `mostrar('Oi')`, `mostrar(distancia(4), linha=2)` | escreve texto ou valor na tela (3 linhas; a linha 1 apaga a tela) |
| `tocar(440, 0.5)`, `tocar('la', 0.5)`, `bip()` | som pela frequência em Hz ou pelo nome da nota, com a duração em segundos |
| `melodia('do re mi fa sol:0.6')` | várias notas seguidas (`:segundos` muda a duração de uma nota, `-` é pausa) |
| `luz('azul')`, `apagar_luz()` | luz do robô: `'azul'`, `'roxo'` ou `'vermelho'` |
| `guardar('contador', 0)`, `ler('contador')` | variáveis guardadas no robô |
| `painel(erro=..., vel=...)` | mostra até 3 valores na tela, um por linha, com o nome na frente (para ver o PID andando) |

| Mais recursos (conferidos no robô em 13/11/2026) | |
|---|---|
| `with ao_mesmo_tempo():` com um `with tarefa():` para cada parte | faz várias coisas ao mesmo tempo (ex.: andar e tocar uma música) e continua quando todas acabam |
| `esperar_botao()`, `botao_apertado()` | os botões da própria controladora: esperar apertar e soltar, ou o número do botão apertado (0 nenhum, 1 esquerda, 2 OK, 3 direita, 4 cima, 5 baixo; o de voltar termina o programa) |
| `with ajustando('kp', 0.4, 0.05):` | ajusta um número com os botões de cima e de baixo enquanto o programa roda, sem reenviar (use `ler('kp')`) |
| `calibrar_na_largada(1, 2)`, `limite_medido(1)` | o robô gira sobre a linha, mede o preto e o branco da própria pista e calcula o limite de cada sensor |
| `graus_do_motor('B')`, `zerar_motor('B')` | quanto o motor girou (o "encoder"): para andar uma distância exata com `motores(...)` ligado |
| `giroscopio(3)`, `zerar_giroscopio(3)` | sensor giroscópio: o ângulo do robô em graus (para virar 90° certinho) |
| `cronometro()`, `zerar_cronometro()` | segundos passados (8 cronômetros: `cronometro(2)`...) |
| `aleatorio(1, 6)` | número sorteado no robô |

| Falharam no robô em 13/11/2026 (em investigação; funcionam no simulador) | |
|---|---|
| `with ajustes(kp=(0.4, 0.05), vel=(25, 5)):` | vários números: esquerda e direita escolhem qual, cima e baixo mudam. No robô, cima e baixo não mudaram o número |
| `with medir_laco(5):` | repete o corpo do laço por 5 s e mostra quantas voltas por segundo ele faz. No robô, ele não andou |

| Ainda não testados no robô (funcionam no simulador) | |
|---|---|
| `rotacoes_do_motor('B')`, `potencia_do_motor('B')`, `velocidade_do_giro(3)` | voltas do motor, potência agora e graus por segundo do giroscópio |
| `arredondar(valor)` | arredondar para o inteiro mais perto |
| `media(luz_refletida(1), 5)` | a média de 5 leituras seguidas do sensor (uma leitura errada pesa menos) |
| `confirmado(lambda: cor_vista(1) == VERDE, 3)` | verdadeiro só se 3 leituras seguidas concordarem (num `if` ou `while`) |
| `enviar_mensagem('erro', erro)`, `mensagem_recebida('kp')` | mensagens pelo Bluetooth (o bloco Mensagens da IDE): para outro robô (`para='nome'`) ou para quem estiver conectado; no simulador as enviadas aparecem em Variáveis |
| `ligar_bluetooth()`, `desligar_bluetooth()` | o Bluetooth do robô |

Os números dos botões da controladora (`BOTAO_CIMA`, `BOTAO_ESQUERDA`...) ficam no `calibracao.py`: se a
tarefa **Teste geral no robô** mostrar outros números, troque lá. Os recursos que ainda não foram testados
seguem a tabela de compilação da própria IDE para esses blocos. A controladora não manda as leituras dos
sensores para o computador (nem para a IDE: o "monitor" dela mostra só o que está ligado em cada porta); com
as mensagens, um programa no robô poderá mandar valores para o celular, depois que o formato delas for
conferido no laboratório (`ferramentas/bluetooth.py --escutar`).

Comparações (`<`, `<=`, `>`, `>=`, `==`, `!=`) com sensores e variáveis do robô funcionam no `if`,
no `elif`, no `while` (também com `not`), em `se(...)` e em `repetir_ate(...)`. Como a leitura
acontece no robô, e não no computador, o `if` e o `while` com sensor viram os blocos de decisão e de
repetição do robô; `and` e `or` viram um `if` dentro do outro. `break` e `continue` funcionam também
dentro de um `if` com sensor (o laço vira o laço do robô e sai por uma variável dele), e `abs(...)`,
`min(...)`, `max(...)`, `round(...)` e o `a if ... else b` com números funcionam com leituras.

## Exemplo

[exemplos/11_seguidor_dois_sensores.py](exemplos/11_seguidor_dois_sensores.py): seguidor básico com
dois sensores (se S1 vê preto vira, senão se S2 vê preto vira para o outro lado, senão anda reto),
conferido no simulador.

## Escolas que usam

Usa o EST-LAB nas suas aulas? [Registre a sua escola](https://github.com/AndreyViolante/est-robot/issues/new?template=escola.yml) (opcional e público, sem dados de
alunos). Ajuda o autor a saber onde a ferramenta está chegando.

## Privacidade

O EST-LAB não coleta nomes, e-mails nem dados de alunos, e as páginas não usam cookies. Ele só gera
números anônimos, contados pelo próprio GitHub:

- uma vez por dia, ao enviar um programa, ele baixa o arquivo `versao.txt` da última versão para saber
  se saiu versão nova; o GitHub conta quantas vezes esse arquivo foi baixado;
- as páginas publicadas (site, programar e simulador) baixam um arquivo pequeno a cada visita, com a
  mesma contagem.

Para desligar no VS Code, ponha `AVISO_DE_VERSAO = False` no `calibracao.py` (isso também desliga o
aviso de versão nova).

## Para quem quer ir além

Os comandos em português geram blocos de [blocos.py](blocos.py), que seguem os blocos da IDE
oficial (fios entre saídas e entradas, parâmetros por número). Os dois podem ser usados juntos: um
programa só de blocos define `PROGRAMA = [start(), ...]` (veja os testes em
[verificar_gabaritos.py](verificar_gabaritos.py)).

| Arquivo | Papel |
|---|---|
| [robo.py](robo.py) | a linguagem em português |
| [blocos.py](blocos.py) | os blocos da IDE |
| [estc.py](estc.py) | o compilador: registradores, threads, fios, saltos |
| [est_protocol.py](est_protocol.py) | o protocolo USB HID (gravar e executar) |
| [enviar.py](enviar.py) | compila o arquivo e envia |
| [simular.py](simular.py) | compila o arquivo e abre o simulador |
| [simulador/](simulador/) | o simulador: VM do robô em JavaScript (`vm.js`), física (`robo.js`), pistas (`mundo.js`) e a página |
| [verificar_gabaritos.py](verificar_gabaritos.py) | testes: compara com a IDE oficial e confere a linguagem |
| [gabaritos/](gabaritos/) | programas compilados pela IDE oficial, usados como referência |
| [ferramentas/decodificar.py](ferramentas/decodificar.py) | mostra o bytecode instrução por instrução |
| [ferramentas/testar_robo.py](ferramentas/testar_robo.py) | teste de conexão com o robô |
| [ferramentas/ver_sensores.py](ferramentas/ver_sensores.py) | mostra a luz dos sensores S1, S2 e S3 na tela do robô (para medir o preto e o branco) |
| [ferramentas/programas_no_robo.py](ferramentas/programas_no_robo.py) | lista, apaga, roda, baixa e copia os programas gravados no robô e mostra a bateria |
| [ferramentas/bluetooth.py](ferramentas/bluetooth.py) | conecta ao robô pelo Bluetooth (como a IDE) e só pergunta firmware, portas e bateria; `--escutar` mostra o que o robô mandar |
| [ferramentas/teste_protocolo.js](ferramentas/teste_protocolo.js) | testa o protocolo da página de programar (USB e Bluetooth) sem o robô |
| [ferramentas/teste_simulador.py](ferramentas/teste_simulador.py) | roda programas no simulador (pelo node) e confere giroscópio, motor, cronômetro, mensagens, o caminho de andar e virar e o seguidor |
| [ferramentas/teste_blocos.py](ferramentas/teste_blocos.py) | ida e volta Python → blocos → Python da página: os dois têm que compilar para os mesmos bytes (precisa do Blockly do npm) |
| [docs/programar/para_blocos.py](docs/programar/para_blocos.py) | o "Trazer da aba Python" da página: lê o programa com o `ast` e monta os blocos |
| [avisos.py](avisos.py) | os avisos antes de enviar: variável sem uso, laço sem fim sem espera, motor ligado no fim |
| [importar_est.py](importar_est.py) / [exportar_est.py](exportar_est.py) | abre um projeto da IDE EST em Python / salva o programa no formato da IDE |
| [simulador/grafico.js](simulador/grafico.js) | guarda a leitura dos sensores no tempo e prepara os pontos do gráfico do simulador |
| [docs/programar/versoes.js](docs/programar/versoes.js) | as versões do programa guardadas no navegador (página de programar) |
| [docs/programar/comandos.js](docs/programar/comandos.js) | os comandos que o autocompletar do editor sugere (o `verificar_gabaritos.py` confere com o `robo.py`) |
| [ferramentas/teste_versoes.js](ferramentas/teste_versoes.js) | testa as versões do programa sem navegador |
| [ferramentas/icones.py](ferramentas/icones.py) | desenha os ícones da página instalável (precisa do Pillow) |
| [ferramentas/rodar.cmd](ferramentas/rodar.cmd) | as tarefas do VS Code usam o Python do pacote, se houver, ou o do computador |
| [ferramentas/atualizar.py](ferramentas/atualizar.py) | tarefa "Atualizar o projeto" (baixa a versão nova sem mexer nos arquivos do professor) |
| [ferramentas/empacotar.py](ferramentas/empacotar.py) | monta o pacote para Windows com o Python dentro |
| [calibracao.py](calibracao.py) | as medidas do robô (roda, entre rodas, motores, preto e branco de cada sensor) |
| [ferramentas/publicar_simulador.py](ferramentas/publicar_simulador.py) | copia o simulador para `docs/simulador/` com o exemplo compilado (a demonstração online) |
| [instalar.bat](instalar.bat) | prepara um computador novo |
| [docs/formato.md](docs/formato.md) | protocolo, estrutura do programa e instruções da VM |

```bash
python verificar_gabaritos.py
```

O resultado esperado é `13/13 gabaritos identicos` e `linguagem em portugues: OK`. O GitHub roda também
`python ferramentas/teste_simulador.py`, `python ferramentas/teste_blocos.py` e os testes em JavaScript a cada envio.

**Já testado no robô:** movimento (com `andar_cm` e `virar_*` calibrados), seguidores de linha
(liga-desliga, proporcional e PID), parar na linha, tela, som, luz, esperar, ultrassom, `se(...)`,
`repetir_ate(...)`, variáveis, `cor_vista`, envio em pedaços e "gravar sem executar".
**Ainda não visto funcionando no robô:** o sensor de toque (os bytes batem com a IDE), `ao_mesmo_tempo`,
os botões da controladora, `ajustando`, rotação do motor, giroscópio, cronômetro, mensagens, o envio pelo
navegador (pelo USB e pelo Bluetooth) e as tarefas de apagar, rodar e copiar programas. Cada comando em português gera exatamente o que a IDE geraria para o bloco equivalente.
A tarefa **Teste geral no robô** passa por todos esses, um de cada vez: manda um programa, diz o que deve
acontecer, pergunta se aconteceu e no fim grava o resumo em `resultado_teste_geral.txt`.

### Versões e testes automáticos

A versão instalada fica no arquivo [VERSAO](VERSAO) e o que mudou em cada uma, no
[NOVIDADES.md](NOVIDADES.md). A cada envio para o GitHub, os testes rodam sozinhos
([.github/workflows/testes.yml](.github/workflows/testes.yml)): conferência com a IDE, testes da
linguagem e erros de escrita nos arquivos Python e JavaScript, o simulador, os blocos e a página inteira num
Chrome sem janela (compila com o Python do navegador, simula, mostra um erro, passa para blocos, salva e
carrega o progresso e repete o principal numa tela de celular com toque, em
[ferramentas/teste_pagina.js](ferramentas/teste_pagina.js)). Uma vez por mês o Dependabot do GitHub
confere se saíram versões novas das peças desses workflows e abre um Pull Request para aprovar
([.github/dependabot.yml](.github/dependabot.yml)).

Para publicar uma versão nova: mude o número no `VERSAO` e no `CITATION.cff` (`version` e
`date-released`), escreva as novidades no `NOVIDADES.md`, faça o commit e o push, e envie a tag com o
mesmo número:

```bash
git tag v0.2.0
git push origin v0.2.0
```

O GitHub testa, monta o pacote para Windows com o Python dentro e publica a versão em Releases
([.github/workflows/publicar.yml](.github/workflows/publicar.yml)). É dessa versão publicada que o
"Atualizar o projeto" dos professores baixa.

## Licença e aviso

Criado por Andrey Violante. É uma ferramenta pedagógica: feita para aulas, clubes e projetos de
robótica, para o aluno aprender a programar.

Código e material sob a [licença MIT](LICENSE): pode usar, copiar e adaptar livremente, mantendo o
aviso de licença.

Para citar num trabalho acadêmico, artigo ou relato de aula, use o botão **Cite this repository** da
página do projeto no GitHub (os dados estão no [CITATION.cff](CITATION.cff)). Cada versão publicada
também fica guardada no [Zenodo](https://doi.org/10.5281/zenodo.23692767), com um DOI permanente; o
DOI de todas as versões é **10.5281/zenodo.23692767**.

Projeto independente, sem relação com o fabricante do robô. O formato foi obtido por engenharia
reversa, para interoperabilidade. Use por sua conta e risco.
