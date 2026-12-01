"""Linguagem em português para programar o robô EST (pensada para aulas).

Cada comando entra no programa na ordem em que aparece. Exemplo:

    from robo import *

    andar(rotacoes=2)
    girar_direita(rotacoes=0.5)

    with para_sempre():
        with se_ver_cor(1, PRETO):
            motores(10, 30)
        with senao():
            motores(30, 10)

Leituras de sensor podem entrar em contas: erro = luz_refletida(1) - luz_refletida(2)
O resultado vira um valor que pode ir para os motores: motores(25 + erro * 0.4, 25 - erro * 0.4)
"""
from __future__ import annotations

import importlib.util as _imp
import math as _m
import os as _os
import sys as _sys
from typing import Callable, Literal

import blocos as _b
from blocos import PRETO, AZUL, VERDE, AMARELO, VERMELHO, BRANCO, MARROM

__all__ = ['PRETO', 'AZUL', 'VERDE', 'AMARELO', 'VERMELHO', 'BRANCO', 'MARROM',
           'configurar', 'andar', 're', 'andar_cm', 'girar_direita', 'girar_esquerda', 'virar_direita',
           'virar_esquerda', 'mover', 'motores', 'parar', 'motor', 'ligar_motor', 'desligar_motor',
           'motor_medio', 'ligar_motor_medio', 'desligar_motor_medio', 'esperar',
           'luz_refletida', 'cor_vista', 'distancia', 'tocado', 'ler', 'guardar',
           'esperar_toque', 'esperar_distancia', 'esperar_luz', 'esperar_cor',
           'mostrar', 'reta', 'circulo', 'retangulo', 'TELA_LARGURA', 'TELA_ALTURA',
           'tocar', 'bip', 'luz', 'apagar_luz',
           'para_sempre', 'repetir', 'repetir_ate', 'repetir_ate_luz', 'repetir_ate_cor',
           'se', 'se_ver_cor', 'se_tocado', 'se_distancia', 'se_luz', 'senao', 'limite',
           'melodia', 'botao_apertado', 'esperar_botao', 'ao_mesmo_tempo', 'tarefa', 'painel', 'ajustando',
           'ajustes', 'medir_laco', 'calibrar_na_largada', 'limite_medido',
           'graus_do_motor', 'rotacoes_do_motor', 'potencia_do_motor', 'zerar_motor', 'giroscopio',
           'velocidade_do_giro', 'zerar_giroscopio', 'cronometro', 'zerar_cronometro', 'aleatorio', 'arredondar',
           'media', 'confirmado',
           'enviar_mensagem', 'mensagem_recebida', 'ligar_bluetooth', 'desligar_bluetooth',
           'BOTAO_CIMA', 'BOTAO_BAIXO', 'BOTAO_ESQUERDA', 'BOTAO_DIREITA', 'BOTAO_CENTRO',
           'novo_programa', 'programa']

# Tipos das opções: o VS Code mostra estes valores no autocompletar enquanto o aluno escreve
# (só ajudam a escrever; quem confere de verdade são os próprios comandos).
PortaSensor = Literal[1, 2, 3, 4]
PortaMotor = Literal['A', 'B', 'C', 'D']
Comparacao = Literal['<', '<=', '>', '>=', '=', '!=']
CorDaLuz = Literal['azul', 'roxo', 'vermelho']
Linha = Literal[1, 2, 3]

POTENCIA_PADRAO = 50
_config = {'esquerdo': 'B', 'direito': 'C', 'sentido': 1, 'roda_cm': 4.3, 'entre_rodas_cm': 12.0, 'pausa': 0.5}


# ---------------------------------------------------------------- programa em construcao

class _Trecho:
    def __init__(self, blocos):
        self.blocos = blocos
        self.ultimo_switch = None


_pilha = []


_MODO_COR = {('3002', '1'), ('2004', '4'), ('2003', '2'), ('2002', '3')}
_MODO_LUZ = {('3002', '2'), ('2004', '5'), ('2003', '3'), ('2002', '4')}


def avisos(blocos):
    """Problemas que não impedem o envio, mas atrapalham o robô."""
    modos = {}
    def percorre(lista):
        for b in lista:
            chave = (b.t, b.mode)
            if chave in _MODO_COR or chave in _MODO_LUZ:
                modos.setdefault(str(b.port).strip(), set()).add('cor' if chave in _MODO_COR else 'luz')
            percorre(b.b1); percorre(b.b2)
            for ramo in getattr(b, 'ramos', []):
                percorre(ramo)
    percorre(blocos)
    return [f'o sensor da porta {p} é usado no modo cor (cor_vista, se_ver_cor...) e no modo luz '
            f'(luz_refletida, se_luz...). Ele vai ficar trocando de modo, fica lento e erra leituras. '
            f'Use um modo só para cada sensor.' for p, m in sorted(modos.items()) if len(m) > 1]


def novo_programa():
    """Começa um programa vazio (o arquivo do aluno não precisa chamar)."""
    _pilha.clear()
    _pilha.append(_Trecho([_b.start()]))


def programa():
    """Lista de blocos do programa escrito até aqui (usada por enviar.py)."""
    if len(_pilha) != 1:
        raise RuntimeError('algum "with" não foi fechado')
    return _pilha[0].blocos


def _adiciona(bloco):
    _pilha[-1].blocos.append(bloco)
    _pilha[-1].ultimo_switch = None
    return bloco


novo_programa()


# ---------------------------------------------------------------- configuracao

def configurar(esquerdo: PortaMotor | None = None, direito: PortaMotor | None = None, invertido: bool | None = None,
               roda_cm: float | None = None, entre_rodas_cm: float | None = None, pausa: float | None = None):
    """Ajusta só este programa ao robô (o que não for informado fica como está no calibracao.py).

    esquerdo, direito   portas dos motores das rodas
    invertido           True se o robô anda de ré quando deveria ir para frente
    roda_cm             diâmetro efetivo da roda (para andar_cm); 4.3 medido no robô EST
    entre_rodas_cm      distância entre as duas rodas (para virar_direita / virar_esquerda)
    pausa               segundos parado depois de cada movimento que freia (0 = sem pausa);
                        sem ela o robô emenda um movimento no outro e erra a virada
    """
    if esquerdo is not None:
        _config['esquerdo'] = str(esquerdo).upper()
    if direito is not None:
        _config['direito'] = str(direito).upper()
    if invertido is not None:
        _config['sentido'] = -1 if invertido else 1
    for nome, valor in (('roda_cm', roda_cm), ('entre_rodas_cm', entre_rodas_cm), ('pausa', pausa)):
        if valor is not None:
            _config[nome] = valor


# luz refletida de cada sensor no preto e no branco, do calibracao.py (para limite())
_PRETO, _BRANCO = {}, {}
AVISO_DE_VERSAO = True        # calibracao.py: False desliga o aviso diário de versão nova (enviar.py)
# números dos botões, os do EV3: a controladora converte a leitura neles (OK 2, cima 4 e baixo 5 vistos no robô do
# lab em 13/11/2026). O de voltar termina o programa.
BOTAO_ESQUERDA, BOTAO_CENTRO, BOTAO_DIREITA, BOTAO_CIMA, BOTAO_BAIXO = 1, 2, 3, 4, 5
_BOTOES = ('BOTAO_ESQUERDA', 'BOTAO_CENTRO', 'BOTAO_DIREITA', 'BOTAO_CIMA', 'BOTAO_BAIXO')


def _carregar_calibracao():
    """Lê o calibracao.py da pasta do projeto, se existir: as medidas do robô valem para todos os programas."""
    pasta = _os.path.dirname(_os.path.abspath(__file__))
    arquivo = _os.path.join(pasta, 'calibracao.py')
    if not _os.path.exists(arquivo):                # pacote para Windows: o projeto fica em sistema/, e o
        arquivo = _os.path.join(pasta, '..', 'calibracao.py')     # calibracao.py na pasta do aluno, em cima
    if not _os.path.exists(arquivo):
        return
    try:
        spec = _imp.spec_from_file_location('calibracao', arquivo)
        cal = _imp.module_from_spec(spec)
        guardava, _sys.dont_write_bytecode = _sys.dont_write_bytecode, True    # sem __pycache__ na pasta do aluno
        try:
            spec.loader.exec_module(cal)
        finally:
            _sys.dont_write_bytecode = guardava
    except SyntaxError as e:
        raise SyntaxError(f'erro no calibracao.py, linha {e.lineno}: confira o que foi mudado lá') from None
    configurar(esquerdo=getattr(cal, 'MOTOR_ESQUERDO', None), direito=getattr(cal, 'MOTOR_DIREITO', None),
               invertido=getattr(cal, 'INVERTIDO', None), roda_cm=getattr(cal, 'RODA_CM', None),
               entre_rodas_cm=getattr(cal, 'ENTRE_RODAS_CM', None), pausa=getattr(cal, 'PAUSA', None))
    global AVISO_DE_VERSAO
    AVISO_DE_VERSAO = bool(getattr(cal, 'AVISO_DE_VERSAO', True))
    _PRETO.update(getattr(cal, 'PRETO', {}))
    _BRANCO.update(getattr(cal, 'BRANCO', {}))
    for nome in _BOTOES:
        if isinstance(getattr(cal, nome, None), int):
            globals()[nome] = getattr(cal, nome)


_carregar_calibracao()


def _sensor(porta):
    """Confere a porta de um sensor (1 a 4). Devolve como veio, para o bloco sair igual ao da IDE."""
    if isinstance(porta, bool) or str(porta).strip() not in ('1', '2', '3', '4'):
        raise ValueError(f'a porta {porta!r} não é de sensor: os sensores vão nas portas 1, 2, 3 ou 4 '
                         '(os motores, nas letras "A" a "D")')
    return porta


def _motor(porta):
    """Confere a porta de um motor ('A' a 'D', maiúscula ou minúscula) e devolve em maiúscula."""
    p = str(porta).strip().upper()
    if p not in ('A', 'B', 'C', 'D'):
        raise ValueError(f'a porta {porta!r} não é de motor: os motores vão nas portas "A", "B", "C" ou "D", '
                         'com aspas (os sensores, nos números 1 a 4)')
    return p


def limite(porta: PortaSensor) -> float:
    """O meio do caminho entre o preto e o branco do sensor, medidos no calibracao.py.
    Ex.: with se_luz(1, '<', limite(1)):   ou   if luz_refletida(1) < limite(1):"""
    p = int(str(porta).strip())
    if p not in _PRETO or p not in _BRANCO:
        raise ValueError(f'meça o preto e o branco do sensor {p} e escreva no calibracao.py (PRETO e BRANCO)')
    return round((_PRETO[p] + _BRANCO[p]) / 2, 1)


def _tanque(construtor, esq, dir_, *extra, **kw):
    e, d = _config['esquerdo'], _config['direito']
    _b.MOTORS = f'{min(e, d)}+{max(e, d)}'
    if e > d:
        esq, dir_ = dir_, esq
    return _adiciona(construtor(esq, dir_, *extra, **kw))


def _pot(p):
    if isinstance(p, Valor):
        return p if _config['sentido'] == 1 else -p
    return _config['sentido'] * p


def _mover(esq, dir_, rotacoes, graus, segundos, frear):
    dados = [v for v in (rotacoes, graus, segundos) if v is not None]
    if len(dados) != 1:
        raise ValueError('diga quanto andar: rotacoes=..., graus=... ou segundos=...')
    esq, dir_ = _pot(esq), _pot(dir_)
    if rotacoes is not None:
        bloco = _tanque(_b.tank_rot, esq, dir_, rotacoes, brake=frear)
    elif graus is not None:
        bloco = _tanque(_b.tank_deg, esq, dir_, graus, brake=frear)
    else:
        bloco = _tanque(_b.tank_sec, esq, dir_, segundos, brake=frear)
    if frear and _config['pausa']:
        _adiciona(_b.wait_sec(_config['pausa']))   # testado no robô: sem a pausa a virada seguinte sai errada
    return bloco


# ---------------------------------------------------------------- movimento

def andar(rotacoes: float | None = None, graus: float | None = None, segundos: float | None = None,
          potencia: float = POTENCIA_PADRAO, frear: bool = True):
    """Anda para frente. Ex.: andar(rotacoes=2), andar(segundos=1.5, potencia=30)"""
    return _mover(potencia, potencia, rotacoes, graus, segundos, frear)


def re(rotacoes: float | None = None, graus: float | None = None, segundos: float | None = None,
       potencia: float = POTENCIA_PADRAO, frear: bool = True):
    """Anda de ré. Ex.: re(rotacoes=1)"""
    return _mover(-potencia, -potencia, rotacoes, graus, segundos, frear)


def andar_cm(cm: float, potencia: float = POTENCIA_PADRAO, frear: bool = True):
    """Anda cm centímetros (negativo = ré). Ajuste o tamanho da roda em configurar(roda_cm=...)."""
    graus = abs(cm) / (_m.pi * _config['roda_cm']) * 360
    p = potencia if cm >= 0 else -potencia
    return _mover(p, p, None, round(graus, 1), None, frear)


def girar_direita(rotacoes: float | None = None, graus: float | None = None, segundos: float | None = None,
                  potencia: float = POTENCIA_PADRAO, frear: bool = True):
    """Gira no lugar para a direita (as rodas giram em sentidos opostos).
    graus e rotações são das rodas; para virar o robô um angulo, use virar_direita."""
    return _mover(potencia, -potencia, rotacoes, graus, segundos, frear)


def girar_esquerda(rotacoes: float | None = None, graus: float | None = None, segundos: float | None = None,
                   potencia: float = POTENCIA_PADRAO, frear: bool = True):
    """Gira no lugar para a esquerda."""
    return _mover(-potencia, potencia, rotacoes, graus, segundos, frear)


def _graus_da_roda(angulo_robo):
    return round(angulo_robo * _config['entre_rodas_cm'] / _config['roda_cm'], 1)


def virar_direita(angulo: float = 90, potencia: float = 30):
    """Vira o robô angulo graus para a direita, no lugar. Calibre com configurar(entre_rodas_cm=...)."""
    return _mover(potencia, -potencia, None, _graus_da_roda(angulo), None, True)


def virar_esquerda(angulo: float = 90, potencia: float = 30):
    """Vira o robô angulo graus para a esquerda, no lugar."""
    return _mover(-potencia, potencia, None, _graus_da_roda(angulo), None, True)


def mover(esquerdo: float, direito: float, rotacoes: float | None = None, graus: float | None = None,
          segundos: float | None = None, frear: bool = True):
    """Cada roda com uma potência, por um tanto de rotações, graus ou segundos (o "Mover Tanque" da IDE).
    Ex.: mover(30, 10, rotacoes=1) faz uma curva aberta para a direita."""
    return _mover(esquerdo, direito, rotacoes, graus, segundos, frear)


def motores(esquerdo: float | Valor, direito: float | Valor):
    """Liga os dois motores e deixa ligados. Aceita números ou valores de sensor/contas."""
    esq, dir_ = _pot(esquerdo), _pot(direito)
    ce = 0 if isinstance(esq, Valor) else esq
    cd = 0 if isinstance(dir_, Valor) else dir_
    blk = _tanque(_b.tank_on, ce, cd)
    e, d = _config['esquerdo'], _config['direito']
    lados = [(1, esq), (2, dir_)] if e < d else [(1, dir_), (2, esq)]
    for entrada, v in lados:
        if isinstance(v, Valor):
            blk.wires.append((entrada, v.bloco, v.saida))
    return blk


def parar(frear: bool = True):
    """Desliga os dois motores."""
    return _tanque(lambda e, d, brake: _b.tank_off(brake), 0, 0, brake=frear)


def motor(porta: PortaMotor, potencia: float = POTENCIA_PADRAO, rotacoes: float | None = None,
          graus: float | None = None, segundos: float | None = None, frear: bool = True):
    """Gira um motor sozinho. Ex.: motor('A', 50, graus=180), motor('D', 30, segundos=2)"""
    dados = [v for v in (rotacoes, graus, segundos) if v is not None]
    if len(dados) > 1:
        raise ValueError('use só um: rotacoes=..., graus=... ou segundos=...')
    p = _motor(porta)
    if rotacoes is not None:
        return _adiciona(_b.motor_rot(p, potencia, rotacoes, frear))
    if segundos is not None:
        return _adiciona(_b.motor_sec(p, potencia, segundos, frear))
    return _adiciona(_b.motor_deg(p, potencia, 360 if graus is None else graus, frear))


def ligar_motor(porta: PortaMotor, potencia: float = POTENCIA_PADRAO):
    """Liga um motor e deixa ligado."""
    return _adiciona(_b.motor_on(_motor(porta), potencia))


def desligar_motor(porta: PortaMotor, frear: bool = True):
    """Desliga um motor."""
    return _adiciona(_b.motor_off(_motor(porta), frear))


def motor_medio(porta: PortaMotor, potencia: float = POTENCIA_PADRAO, rotacoes: float | None = None,
                graus: float | None = None, segundos: float | None = None, frear: bool = True):
    """Gira o motor médio (o menor do kit) sozinho. Igual ao motor(), mas para o motor médio.
    Ex.: motor_medio('A', 50, graus=180), motor_medio('C', 30, segundos=2)"""
    dados = [v for v in (rotacoes, graus, segundos) if v is not None]
    if len(dados) > 1:
        raise ValueError('use só um: rotacoes=..., graus=... ou segundos=...')
    p = _motor(porta)
    if rotacoes is not None:
        return _adiciona(_b.motor_medio_rot(p, potencia, rotacoes, frear))
    if segundos is not None:
        return _adiciona(_b.motor_medio_sec(p, potencia, segundos, frear))
    return _adiciona(_b.motor_medio_deg(p, potencia, 360 if graus is None else graus, frear))


def ligar_motor_medio(porta: PortaMotor, potencia: float = POTENCIA_PADRAO):
    """Liga um motor médio e deixa ligado."""
    return _adiciona(_b.motor_medio_on(_motor(porta), potencia))


def desligar_motor_medio(porta: PortaMotor, frear: bool = True):
    """Desliga um motor médio."""
    return _adiciona(_b.motor_medio_off(_motor(porta), frear))


def esperar(segundos: float):
    """Espera alguns segundos."""
    return _adiciona(_b.wait_sec(segundos))


# ---------------------------------------------------------------- valores e contas

def _const(v):
    if isinstance(v, str):
        raise TypeError('não dá para juntar um texto com uma leitura de sensor usando "+": mostre o texto e o valor '
                        'separados, ex.: mostrar("Luz:") e mostrar(valor, linha=2), ou use painel(luz=valor)')
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        raise TypeError(f'não sei fazer conta com {v!r}')
    return v


class Valor:
    """Um número que só existe no robô (leitura de sensor ou resultado de conta)."""
    def __init__(self, bloco, saida, byte=False, cor=False):
        self.bloco, self.saida, self.byte, self.cor = bloco, saida, byte, cor

    def _conta(self, op, outro, invertido=False):
        a, b = (outro, self) if invertido else (self, outro)
        kw = {}
        for nome, lado in (('a', a), ('b', b)):
            if isinstance(lado, Valor):
                kw[nome] = (lado.bloco, lado.saida)
            else:
                kw['c' + nome] = _const(lado)
        return Valor(_adiciona(_b.math(op, **kw)), 1)

    def __add__(self, o): return self._conta('+', o)
    def __radd__(self, o): return self._conta('+', o, True)
    def __sub__(self, o): return self._conta('-', o)
    def __rsub__(self, o): return self._conta('-', o, True)
    def __mul__(self, o): return self._conta('*', o)
    def __rmul__(self, o): return self._conta('*', o, True)
    def __truediv__(self, o): return self._conta('/', o)
    def __rtruediv__(self, o): return self._conta('/', o, True)
    def __neg__(self): return self._conta('-', 0, True)

    def _compara(self, op, outro):
        kw = {'a': (self.bloco, self.saida)}
        if isinstance(outro, Valor):
            kw['b'] = (outro.bloco, outro.saida)
        elif isinstance(outro, str):
            kw['cb'] = _numero_da_cor(outro, self)
        else:
            kw['cb'] = _const(outro)
        return Condicao(_adiciona(_b.compare(op, **kw)))

    def __lt__(self, o): return self._compara('<', o)
    def __le__(self, o): return self._compara('<=', o)
    def __gt__(self, o): return self._compara('>', o)
    def __ge__(self, o): return self._compara('>=', o)
    def __eq__(self, o): return self._compara('=', o)
    def __ne__(self, o): return self._compara('!=', o)
    __hash__ = object.__hash__

    def __bool__(self):
        raise TypeError('esse valor do robô não funciona aqui: use ele num "if", num "while" ou num '
                        '"a if ... else b"')

    def __abs__(self):
        """abs(erro): o robô guarda o valor e troca o sinal quando ele é negativo."""
        v = self + 0 if self.byte else self
        nome = _variavel_logica('_abs')
        guardar(nome, v)
        with se(v < 0):
            guardar(nome, -v)
        return ler(nome)

    def __round__(self, casas=None):
        if casas is not None:
            raise TypeError('no robô, round(...) só arredonda para o inteiro mais perto: use round(valor)')
        return arredondar(self)

    def _so_no_robo(self, *_):
        raise TypeError('a leitura de um sensor só existe no robô: int() e float() não funcionam com ela. '
                        'Para arredondar no robô, use round(...) ou arredondar(...)')

    __int__ = __float__ = _so_no_robo


# numero que cor_vista() devolve para cada cor. No robo (2026-10-16) o preto deu 1 e o branco oscilou entre 6 e 0:
# 0 = nenhuma cor, quando o sensor nao tem certeza (longe do chao, luz forte)
_NUMERO_DA_COR = {PRETO: 1, AZUL: 2, VERDE: 3, AMARELO: 4, VERMELHO: 5, BRANCO: 6, MARROM: 7}


def _numero_da_cor(cor, valor):
    if not valor.cor:
        raise TypeError('nomes de cor (PRETO, VERDE...) só podem ser comparados com cor_vista(...)')
    if cor not in _NUMERO_DA_COR:
        raise TypeError('compare uma cor por vez, ex.: se(cor_vista(1) == VERDE)')
    return _NUMERO_DA_COR[cor]


class Condicao:
    """Resultado de uma comparação feita no robô (ex.: distancia(4) < 20)."""
    def __init__(self, bloco):
        self.bloco, self.saida = bloco, 3

    def __bool__(self):
        raise TypeError('essa comparação do robô não funciona aqui: use ela num "if", num "while" ou num '
                        '"a if ... else b"')


def luz_refletida(porta: PortaSensor) -> Valor:
    """Lê a luz refletida (0 = escuro, 100 = claro) do sensor de cor na porta."""
    return Valor(_adiciona(_b.sensor_refl(_sensor(porta))), 7)


def cor_vista(porta: PortaSensor) -> Valor:
    """Lê a cor vista pelo sensor. Compare com os nomes: with se(cor_vista(1) == VERDE):
    Na tela aparece um número: PRETO = 1, AZUL = 2, VERDE = 3, AMARELO = 4, VERMELHO = 5, BRANCO = 6,
    e 0 quando o sensor não reconhece a cor (o branco às vezes dá 0).
    Para linha preta no chão branco, luz_refletida é mais confiável."""
    return Valor(_adiciona(_b.sensor_color_id(_sensor(porta))), 5, byte=True, cor=True)


def distancia(porta: PortaSensor) -> Valor:
    """Lê a distância em centímetros do sensor ultrassônico na porta."""
    return Valor(_adiciona(_b.ultrasonic_cm(_sensor(porta))), 4)


def tocado(porta: PortaSensor) -> Valor:
    """Lê o sensor de toque: 1 = apertado, 0 = solto."""
    return Valor(_adiciona(_b.touch_state(_sensor(porta))), 2, byte=True)


def botao_apertado() -> Valor:
    """Número do botão da controladora que está apertado: 0 = nenhum, BOTAO_ESQUERDA = 1, BOTAO_CENTRO = 2 (o OK),
    BOTAO_DIREITA = 3, BOTAO_CIMA = 4, BOTAO_BAIXO = 5. Um botão por vez. O de voltar termina o programa."""
    return Valor(_adiciona(_b.Blk(3001, 1, '2|1|0|0', ' ')), 3, byte=True)


# Os comandos abaixo (rotação do motor, giroscópio, cronômetro, aleatório, arredondar) seguem a tabela de
# compilação da própria IDE, mas ainda não foram conferidos no robô.

def graus_do_motor(porta: PortaMotor) -> Valor:
    """Quantos graus o motor girou desde o começo (ou desde zerar_motor). Conferido no robô em 13/11/2026."""
    return Valor(_adiciona(_b.motor_rotation(_motor(porta), 1)), 3)


def rotacoes_do_motor(porta: PortaMotor) -> Valor:
    """Quantas voltas o motor deu desde o começo (ou desde zerar_motor). Ainda não conferido no robô."""
    return Valor(_adiciona(_b.motor_rotation(_motor(porta), 2)), 4)


def potencia_do_motor(porta: PortaMotor) -> Valor:
    """A potência com que o motor está girando agora. Ainda não conferido no robô."""
    return Valor(_adiciona(_b.motor_rotation(_motor(porta), 3)), 5)


def zerar_motor(porta: PortaMotor):
    """Volta a contagem de graus do motor para 0. Conferido no robô em 13/11/2026."""
    return _adiciona(_b.motor_rotation(_motor(porta), 7))


def giroscopio(porta: PortaSensor) -> Valor:
    """Ângulo do robô em graus, lido pelo giroscópio, desde o começo (ou desde zerar_giroscopio).
    Conferido no robô em 13/11/2026."""
    return Valor(_adiciona(_b.gyro(_sensor(porta), 1)), 3)


def velocidade_do_giro(porta: PortaSensor) -> Valor:
    """Quantos graus por segundo o robô está girando, lido pelo giroscópio. Ainda não conferido no robô."""
    return Valor(_adiciona(_b.gyro(_sensor(porta), 2)), 4)


def zerar_giroscopio(porta: PortaSensor):
    """Volta o ângulo do giroscópio para 0 (deixe o robô parado). Conferido no robô em 13/11/2026."""
    return _adiciona(_b.gyro(_sensor(porta), 6))


def _cronometro(numero):
    if isinstance(numero, bool) or not isinstance(numero, int) or numero not in range(1, 9):
        raise ValueError(f'cronômetro {numero!r} não existe: o robô tem os cronômetros 1 a 8')
    return numero


def cronometro(numero: int = 1) -> Valor:
    """Segundos passados desde o começo do programa (ou desde zerar_cronometro). O robô tem 8 cronômetros.
    Conferido no robô em 13/11/2026."""
    return Valor(_adiciona(_b.timer(_cronometro(numero), 1)), 4)


def zerar_cronometro(numero: int = 1):
    """Volta o cronômetro para 0 e ele recomeça a contar. Conferido no robô em 13/11/2026."""
    return _adiciona(_b.timer(_cronometro(numero), 3))


def aleatorio(minimo: int, maximo: int) -> Valor:
    """Um número inteiro sorteado entre minimo e maximo (os dois podem sair). Conferido no robô em 13/11/2026."""
    if _const(minimo) > _const(maximo):
        raise ValueError(f'aleatorio({minimo}, {maximo}): o primeiro número tem que ser o menor')
    return Valor(_adiciona(_b.random_num(minimo, maximo)), 5)


def arredondar(valor: float | Valor) -> float | Valor:
    """Arredonda para o inteiro mais perto. Ex.: mostrar(arredondar(luz_refletida(1) / 10))
    Ainda não conferido no robô."""
    if isinstance(valor, Valor):
        return Valor(_adiciona(_b.round_num(1, src=valor.bloco, out=valor.saida)), 3)
    return round(_const(valor))


# ---------------------------------------------------------------- leituras mais confiáveis

def _vezes_valida(vezes, oque):
    if isinstance(vezes, bool) or not isinstance(vezes, int) or not 1 <= vezes <= 20:
        raise ValueError(f'{oque}: o número de vezes vai de 1 a 20 e precisa estar escrito no programa (ex.: 5)')
    return vezes


def media(leitura: float | Valor, vezes: int = 5) -> float | Valor:
    """A média de várias leituras seguidas do mesmo sensor: uma leitura errada pesa menos.
    Ex.: if media(luz_refletida(1), 5) < limite(1):   Ainda não conferido no robô."""
    _vezes_valida(vezes, 'media(...)')
    if not isinstance(leitura, Valor):
        return _const(leitura)
    if leitura.cor:
        raise TypeError('media(...) não serve para cor_vista(...): a média de duas cores não é uma cor. '
                        'Para confirmar uma cor, use confirmado(lambda: cor_vista(1) == VERDE, 3)')
    bloco = leitura.bloco
    if bloco.wires:
        raise TypeError('media(...) precisa da leitura do sensor direto, ex.: media(luz_refletida(1), 5) '
                        '(faça a conta depois: media(luz_refletida(1), 5) - 50)')
    total = leitura
    for _ in range(vezes - 1):              # lê de novo: um bloco igual ao da leitura, logo depois
        nova = Valor(_adiciona(_b.Blk(bloco.t, bloco.mode, bloco.params, bloco.port, [])), leitura.saida,
                     byte=leitura.byte)
        total = total + nova
    return total / vezes if vezes > 1 else total


def confirmado(condicao: Callable[[], Condicao], vezes: int = 3, intervalo: float = 0.02) -> Condicao:
    """A comparação é verdadeira em várias leituras seguidas (com intervalo segundos entre elas)? Uma leitura só
    engana: a borda da linha ou uma sujeira parecem verde por um instante. A comparação vai num lambda, para
    ser lida de novo a cada vez. Ex.: if confirmado(lambda: cor_vista(1) == VERDE, 3):
    Ainda não conferido no robô."""
    if not callable(condicao):
        raise TypeError('use confirmado(lambda: ..., 3), ex.: confirmado(lambda: cor_vista(1) == VERDE, 3)')
    _vezes_valida(vezes, 'confirmado(...)')
    intervalo = _const(intervalo)
    primeira = condicao()
    cond = _como_condicao(primeira)
    if cond is None:                        # comparação do Python: não muda de uma leitura para outra
        return primeira
    nome = _variavel_logica('_confirmado')
    guardar(nome, 0)

    def proxima(n, c):
        with se(c):
            if n == vezes:
                guardar(nome, 1)
                return
            if intervalo > 0:
                esperar(intervalo)
            outra = _como_condicao(condicao())
            if outra is None:
                raise TypeError('confirmado(...) precisa de uma comparação com sensor, ex.: '
                                'confirmado(lambda: distancia(4) < 10, 3)')
            proxima(n + 1, outra)
    proxima(1, cond)
    return ler(nome) == 1


# Mensagens pelo Bluetooth: o bloco Mensagens da IDE, como as caixas de mensagem do EV3 (um título e um valor).
# Seguem a tabela de compilação da IDE, mas ainda não foram conferidos no robô.

def _texto_curto(texto, oque):
    t = str(texto)
    if not t or '|' in t or any(ord(c) > 126 or ord(c) < 32 for c in t):
        raise ValueError(f'{oque} {texto!r} não serve: use letras sem acento, números e _ (sem "|")')
    return t


def enviar_mensagem(titulo: str, valor: float | str | bool | Valor, para: str = 'EST-LAB'):
    """Manda uma mensagem pelo Bluetooth: para outro robô (para='nome do robô') ou para a página de programar
    conectada pelo Bluetooth (para='EST-LAB', o padrão). Ex.: enviar_mensagem('erro', erro)
    Ainda não conferido no robô."""
    titulo, para = _texto_curto(titulo, 'o título'), _texto_curto(para, 'o nome de quem recebe')
    if isinstance(valor, Valor):
        return _adiciona(_b.message_send(titulo, para, 0, src=valor.bloco, out=valor.saida))
    if isinstance(valor, str):
        valor = _texto_curto(valor, 'a mensagem')
    elif not isinstance(valor, bool):
        valor = _const(valor)
    return _adiciona(_b.message_send(titulo, para, valor))


def mensagem_recebida(titulo: str) -> Valor:
    """O último número que chegou pelo Bluetooth com esse título (0 enquanto nada chegou).
    Ex.: kp = mensagem_recebida('kp')   Ainda não conferido no robô."""
    return Valor(_adiciona(_b.message_receive_num(_texto_curto(titulo, 'o título'))), 11)


def ligar_bluetooth():
    """Liga o Bluetooth do robô. Ainda não conferido no robô."""
    return _adiciona(_b.bluetooth(True))


def desligar_bluetooth():
    """Desliga o Bluetooth do robô. Ainda não conferido no robô."""
    return _adiciona(_b.bluetooth(False))


def ler(nome: str) -> Valor:
    """Lê o número guardado numa variável do robô. Ex.: ler('contador')"""
    return Valor(_adiciona(_b.var_rn(nome)), 2)


def guardar(nome: str, valor: float | Valor):
    """Guarda um número ou valor numa variável do robô. Ex.: guardar('erro', erro)"""
    if isinstance(valor, Valor):
        return _adiciona(_b.var_wn(nome, src=valor.bloco, out=valor.saida))
    return _adiciona(_b.var_wn(nome, _const(valor)))


# ---------------------------------------------------------------- esperas por sensor

def esperar_botao():
    """Espera apertar e soltar um botão da controladora (bom para largar o robô). Conferido no robô em 13/11/2026."""
    with repetir_ate(lambda: botao_apertado() != 0):
        pass
    with repetir_ate(lambda: botao_apertado() == 0):
        pass


def _cmp(comparacao):
    try:
        return _b.CMP_SENSOR[comparacao]
    except KeyError:
        raise ValueError(f'comparação {comparacao!r} invalida: use "<", "<=", ">", ">=", "=" ou "!="') from None


def esperar_toque(porta: PortaSensor):
    """Espera o sensor de toque ser apertado."""
    return _adiciona(_b.wait_touch(_sensor(porta)))


def esperar_distancia(porta: PortaSensor, comparacao: Comparacao, cm: float):
    """Espera a distância ficar menor/maior que cm. Ex.: esperar_distancia(4, '<', 20)"""
    return _adiciona(_b.wait_dist(_sensor(porta), _cmp(comparacao), cm))


def esperar_luz(porta: PortaSensor, comparacao: Comparacao, valor: float):
    """Espera a luz refletida passar de um valor. Ex.: esperar_luz(1, '<', 30)"""
    return _adiciona(_b.wait_refl(_sensor(porta), _cmp(comparacao), valor))


def esperar_cor(porta: PortaSensor, cor: int):
    """Espera o sensor ver a cor. Ex.: esperar_cor(1, VERDE)"""
    return _adiciona(_b.wait_color(_sensor(porta), cor))


# ---------------------------------------------------------------- tela, som e luz

def _ascii(texto):
    import unicodedata
    t = unicodedata.normalize('NFKD', str(texto))
    return ''.join(c for c in t if ord(c) < 128)


LINHAS_DA_TELA = {1: 0, 2: 20, 3: 40}     # conferido no robo em 2026-10-13: abaixo de y=40 o texto nao aparece


def mostrar(texto: str | float | Valor, linha: Linha = 1, x: int = 0, limpar: bool | None = None, y: int | None = None):
    """Escreve um texto ou um valor na tela do robô, que tem 3 linhas.
    Ex.: mostrar('Luz:'), mostrar(luz_refletida(1), linha=2)
    Escrever na linha 1 apaga a tela antes; nas linhas 2 e 3 escreve sem apagar."""
    if y is None:
        if linha not in LINHAS_DA_TELA:
            raise ValueError('a tela tem 3 linhas: use linha=1, linha=2 ou linha=3')
        y = LINHAS_DA_TELA[linha]
    elif not 0 <= y <= 40:
        raise ValueError(f'y={y} não cabe na tela: use y de 0 a 40 (ou linha=1, 2, 3)')
    if limpar is None:
        limpar = y == 0
    if isinstance(texto, Valor):
        if texto.byte:
            texto = texto + 0        # a tela converte numero de 4 bytes em texto; leituras de 1 byte passam por uma conta
        return _adiciona(_b.display_val(texto.bloco, texto.saida, x, y, limpar))
    return _adiciona(_b.display(_ascii(texto), x, y, limpar))


# Desenhos na tela: ela tem 178 x 128 pontos, com o (0, 0) no canto de cima à esquerda (o centro é 89, 64).
# A cor é preta; branco=True desenha em branco (ex.: um brilho dentro de uma bolinha preta).
TELA_LARGURA, TELA_ALTURA = 178, 128


def _ponto(nome, valor, maximo):
    if isinstance(valor, bool) or not isinstance(valor, (int, float)):
        raise TypeError(f'{nome} precisa ser um número, ex.: {nome}=50')
    if not 0 <= valor <= maximo:
        raise ValueError(f'{nome}={valor} fica fora da tela: use de 0 a {maximo} '
                         f'(a tela tem {TELA_LARGURA} x {TELA_ALTURA} pontos)')
    return round(valor)


def reta(x1: int, y1: int, x2: int, y2: int, limpar: bool = False, branco: bool = False):
    """Desenha uma reta na tela, de (x1, y1) até (x2, y2). Ex.: reta(40, 100, 138, 100)"""
    return _adiciona(_b.draw_line(_ponto('x1', x1, TELA_LARGURA - 1), _ponto('y1', y1, TELA_ALTURA - 1),
                                  _ponto('x2', x2, TELA_LARGURA - 1), _ponto('y2', y2, TELA_ALTURA - 1),
                                  limpar, branco))


def circulo(x: int, y: int, raio: int, cheio: bool = False, limpar: bool = False, branco: bool = False):
    """Desenha um círculo com o centro em (x, y). cheio=True pinta por dentro.
    Ex.: circulo(89, 64, 20), circulo(60, 48, 8, cheio=True)"""
    return _adiciona(_b.draw_circle(_ponto('x', x, TELA_LARGURA - 1), _ponto('y', y, TELA_ALTURA - 1),
                                    _ponto('raio', raio, TELA_ALTURA - 1), cheio, limpar, branco))


def retangulo(x: int, y: int, largura: int, altura: int, cheio: bool = False, limpar: bool = False,
              branco: bool = False):
    """Desenha um retângulo com o canto de cima à esquerda em (x, y). Ex.: retangulo(10, 10, 50, 30)"""
    return _adiciona(_b.draw_rect(_ponto('x', x, TELA_LARGURA - 1), _ponto('y', y, TELA_ALTURA - 1),
                                  _ponto('largura', largura, TELA_LARGURA), _ponto('altura', altura, TELA_ALTURA),
                                  cheio, limpar, branco))


_NOTAS = {'do': 0, 'do#': 1, 're': 2, 're#': 3, 'mi': 4, 'fa': 5, 'fa#': 6, 'sol': 7, 'sol#': 8,
          'la': 9, 'la#': 10, 'si': 11}
_SEM_ACENTO = str.maketrans('óéíáú', 'oeiau')
_FREQ_MIN = 300                 # a IDE só aceita de 300 a 10000 Hz


def _frequencia(nota):
    """'la' -> 880 (oitava 5 se não disser), 'la4' -> 440, 'do#5' -> 554, 'ré' -> 587."""
    texto = str(nota).strip().lower().translate(_SEM_ACENTO)
    nome = texto.rstrip('0123456789')
    oitava = int(texto[len(nome):] or 5)
    if nome not in _NOTAS:
        raise ValueError(f'não conheço a nota {nota!r}: use do, re, mi, fa, sol, la, si '
                         f'(com # para sustenido e o número da oitava, ex.: "do#5")')
    freq = round(440 * 2 ** ((_NOTAS[nome] - 9) / 12 + oitava - 4))
    if freq < _FREQ_MIN:
        raise ValueError(f'a nota {nota!r} é grave demais para o robô ({freq} Hz): use uma oitava acima, '
                         f'ex.: "{nome}{oitava + 1}"')
    return freq


_X_DO_VALOR = 70              # um nome de até 6 letras cabe antes disso (8 letras já encostavam em x=80)


def painel(**valores: float | Valor):
    """Mostra até 3 valores na tela do robô, um por linha, com o nome na frente. Bom para ver o PID andando:
    painel(erro=ler('erro'), vel=ler('vel'), s1=luz_refletida(1))
    A controladora não manda as leituras para o computador, então a tela dela é o jeito de ver os números.
    Num laço muito rápido, a tela deixa o laço um pouco mais lento."""
    if not 1 <= len(valores) <= 3:
        raise ValueError('painel(...) mostra de 1 a 3 valores, um por linha, ex.: painel(erro=ler("erro"))')
    for linha, (nome, valor) in enumerate(valores.items(), 1):
        mostrar(f'{nome[:5]}:', linha=linha)
        mostrar(valor if isinstance(valor, Valor) else str(valor), linha=linha, x=_X_DO_VALOR, limpar=False)


def tocar(frequencia: float | str = 440, segundos: float = 1, volume: int = 100):
    """Toca um som e espera ele acabar. Ex.: tocar(440, 0.5) ou, pelo nome da nota, tocar('la', 0.5).
    Notas: do re mi fa sol la si (sustenido: 'do#'), na oitava 5 se não disser outra ('la4' = 440 Hz)."""
    if isinstance(frequencia, str):
        frequencia = _frequencia(frequencia)
    return _adiciona(_b.sound_tone(frequencia, segundos, volume))


def melodia(notas: str, tempo: float = 0.3, volume: int = 100):
    """Toca uma sequência de notas separadas por espaço. Cada nota dura tempo segundos;
    'nota:segundos' muda a duração de uma nota e '-' é uma pausa. Ex.: melodia('do re mi fa sol:0.6')"""
    for parte in str(notas).split():
        nota, _, duracao = parte.partition(':')
        segundos = float(duracao) if duracao else tempo
        if nota == '-':
            esperar(segundos)
        else:
            tocar(nota, segundos, volume)


def bip():
    """Um bip curto."""
    return tocar(880, 0.2)


_CORES_LUZ = {'azul': 0, 'roxo': 1, 'vermelho': 2}      # conferido no robo em 2026-10-13


def luz(cor: CorDaLuz = 'azul', piscar: bool = False):
    """Acende a luz do robô: 'azul', 'roxo' ou 'vermelho'."""
    try:
        return _adiciona(_b.light_on(_CORES_LUZ[cor.lower()], piscar))
    except KeyError:
        raise ValueError('cores da luz: "azul", "roxo" ou "vermelho"') from None


def apagar_luz():
    """Apaga a luz do robo."""
    return _adiciona(_b.light_off())


# ---------------------------------------------------------------- loops e decisoes

class _Bloco:
    def __init__(self, bloco, ramo, abre_senao=False, condicao_no_fim=None):
        self.bloco, self.ramo, self.abre_senao = bloco, ramo, abre_senao
        self.condicao_no_fim = condicao_no_fim

    def __enter__(self):
        _pilha.append(_Trecho(self.ramo))
        return self

    def __exit__(self, tipo_erro, *erro):
        if self.condicao_no_fim and tipo_erro is None:
            cond = self.condicao_no_fim()
            if not isinstance(cond, Condicao):
                raise TypeError('repetir_ate precisa de uma comparação, ex.: repetir_ate(lambda: distancia(4) < 20)')
            self.bloco.wires.append((13, cond.bloco, cond.saida))
        _pilha.pop()
        _pilha[-1].ultimo_switch = self.bloco if self.abre_senao else None
        return False


def para_sempre():
    """Repete para sempre o que estiver dentro do with."""
    blk = _adiciona(_b.loop_forever())
    return _Bloco(blk, blk.b1)


def repetir(vezes: int):
    """Repete vezes vezes o que estiver dentro do with."""
    blk = _adiciona(_b.loop_count(vezes))
    return _Bloco(blk, blk.b1)


def repetir_ate(condicao: Callable[[], Condicao]):
    """Repete até a condição acontecer. A condição vai num lambda para ser medida a cada volta:
    with repetir_ate(lambda: distancia(4) < 20): ..."""
    if not callable(condicao):
        raise TypeError('use repetir_ate(lambda: ...), ex.: repetir_ate(lambda: distancia(4) < 20)')
    blk = _adiciona(_b.Blk(2003, 35, _b.LOOP_PARAMS, '', label='01'))
    return _Bloco(blk, blk.b1, condicao_no_fim=condicao)


def repetir_ate_luz(porta: PortaSensor, comparacao: Comparacao, valor: float):
    """Repete até a luz refletida passar de um valor. Ex.: repetir_ate_luz(1, '<', 30)"""
    blk = _adiciona(_b.loop_refl(_sensor(porta), _cmp(comparacao), valor))
    return _Bloco(blk, blk.b1)


def repetir_ate_cor(porta: PortaSensor, cor: int):
    """Repete até o sensor ver a cor."""
    blk = _adiciona(_b.loop_color(_sensor(porta), cor))
    return _Bloco(blk, blk.b1)


class _Paralelo(_Bloco):
    """O with ao_mesmo_tempo(): só aceita "with tarefa():" dentro."""
    def __enter__(self):
        super().__enter__()
        _pilha[-1].paralelo = self.bloco
        return self

    def __exit__(self, tipo_erro, *erro):
        if tipo_erro is None:
            if self.ramo:
                raise SyntaxError('dentro do "with ao_mesmo_tempo():" ponha cada parte num "with tarefa():"')
            if len(self.bloco.ramos) < 2:
                raise SyntaxError('"with ao_mesmo_tempo():" precisa de pelo menos duas "with tarefa():"')
        return super().__exit__(tipo_erro, *erro)


def ao_mesmo_tempo():
    """Faz várias partes do programa ao mesmo tempo, cada uma num "with tarefa():". Ex.:
        with ao_mesmo_tempo():
            with tarefa():
                andar_cm(30)
            with tarefa():
                melodia('do re mi')
    Continua depois que todas as tarefas acabarem. Conferido no robô em 13/11/2026."""
    blk = _adiciona(_b.Blk(9001, 1, '', ' '))
    blk.ramos = []
    return _Paralelo(blk, [])


def tarefa():
    """Uma parte de um "with ao_mesmo_tempo():"."""
    paralelo = getattr(_pilha[-1], 'paralelo', None)
    if paralelo is None:
        raise SyntaxError('"with tarefa():" só funciona logo dentro de um "with ao_mesmo_tempo():"')
    ramo = []
    paralelo.ramos.append(ramo)
    return _Bloco(paralelo, ramo)


def _se(blk):
    return _Bloco(_adiciona(blk), blk.b1, abre_senao=True)


def se(condicao: Condicao):
    """Faz o que estiver dentro se a comparação for verdadeira. Ex.: with se(distancia(4) < 20):"""
    if not isinstance(condicao, Condicao):
        raise TypeError('se(...) precisa de uma comparação, ex.: se(distancia(4) < 20)')
    return _se(_b.switch_logic(condicao.bloco, condicao.saida))


def se_ver_cor(porta: PortaSensor, cor: int):
    """Faz o que estiver dentro se o sensor da porta ver a cor (ou uma das cores: PRETO + VERDE)."""
    return _se(_b.switch_color(_sensor(porta), cor))


def se_tocado(porta: PortaSensor):
    """Faz o que estiver dentro se o sensor de toque estiver apertado."""
    return _se(_b.switch_touch(_sensor(porta)))


def se_distancia(porta: PortaSensor, comparacao: Comparacao, cm: float):
    """Ex.: with se_distancia(4, '<', 20):"""
    return _se(_b.switch_dist(_sensor(porta), _cmp(comparacao), cm))


def se_luz(porta: PortaSensor, comparacao: Comparacao, valor: float):
    """Ex.: with se_luz(1, '<', 30):"""
    return _se(_b.switch_refl(_sensor(porta), _cmp(comparacao), valor))


def senao():
    """O que fazer quando a condição do "with se_..." logo acima não acontece."""
    sw = _pilha[-1].ultimo_switch
    if sw is None:
        raise SyntaxError('"with senao()" precisa vir logo depois de um "with se_..."')
    return _Bloco(sw, sw.b2)


# ---------------------------------------------------------------- if e while do Python
# enviar.py troca cada if/while do programa do aluno por estas peças: quando a condição é do robô
# (sensor, variável do robô), elas montam os blocos se/senão/repetir; quando é do Python, o if/while
# funciona como sempre.

_INVERSO = {'1': '2', '2': '1', '3': '6', '6': '3', '4': '5', '5': '4'}     # modos do Comparar: = != > >= < <=


def _nao(cond):
    """A comparação ao contrário (< vira >=, = vira !=). Se ela acabou de ser feita, só inverte o bloco;
    senão faz um bloco novo, para não mudar uma comparação guardada que o programa ainda usa."""
    velho = cond.bloco
    if _pilha[-1].blocos and _pilha[-1].blocos[-1] is velho:
        velho.mode = _INVERSO[velho.mode]
        return cond
    return Condicao(_adiciona(_b.Blk(velho.t, _INVERSO[velho.mode], velho.params, velho.port, velho.wires)))


def _como_condicao(valor, negar=False):
    """A comparação do robô que decide o if/while, ou None quando a condição é do Python."""
    if isinstance(valor, Valor):
        valor = (valor + 0 if valor.byte else valor) != 0      # "if tocado(4):" = "if tocado(4) != 0:"
    if isinstance(valor, Condicao):
        return _nao(valor) if negar else valor
    return None


class _Decisao:
    """Um if do aluno: se(...)/senao() quando a condição é do robô, if comum quando é do Python."""
    def __init__(self, valor, negar=False):
        self.cond = _como_condicao(valor, negar)
        self.python = None if self.cond is not None else (not valor if negar else bool(valor))
        self.trecho = None

    def _entra(self, bloco):
        self.trecho = bloco
        bloco.__enter__()
        return True

    def sim(self):
        return self._entra(se(self.cond)) if self.cond is not None else self.python

    def nao(self):
        return self._entra(senao()) if self.cond is not None else not self.python

    def fim(self):
        if self.trecho is not None:
            self.trecho.__exit__(None, None, None)
            self.trecho = None


class _Saidas:
    """break e continue de um laço do aluno. O enviar.py troca cada um por "if laco.sair(): break" (ou
    "if laco.pular(): continue") e põe o que vem depois deles na volta dentro de "if laco.seguindo():".

    No laço do Python, um break solto (num if do Python) sai de verdade. Quando ele está dentro de um if com
    sensor, quem decide é o robô: o break guarda 2 numa variável do robô (o continue guarda 1), o resto da
    volta só roda com ela em 0 e o laço confere a variável. Um while True vira o laço do robô na hora; um laço
    do Python com fim (while n < 3, for) continua repetindo no Python, cada volta dentro de "se o robô não saiu"."""
    sempre = False
    tem_break = False

    def _prepara_saidas(self):
        self.sai = _variavel_logica('_saida')
        self.armado = False         # já existe a variável de saída no robô (laço do Python com break do robô)
        self.guardas = []           # os "se o robô não saiu" de cada volta seguinte
        self.base = self.inicio = None

    def _comeca_volta_python(self):
        if self.armado:
            guarda = se(ler(self.sai) < 2)
            guarda.__enter__()
            self.guardas.append(guarda)
            guardar(self.sai, 0)
        self.base, self.inicio = len(_pilha), len(_pilha[-1].blocos)

    def _dentro_do_robo(self):
        """O break/continue está dentro de um bloco do robô (um if com sensor) aberto nesta volta."""
        return self.base is not None and len(_pilha) > self.base

    def _arma(self):
        if not self.armado:         # a variável começa em 0 no começo desta volta
            _pilha[self.base - 1].blocos.insert(self.inicio, _b.var_wn(self.sai, 0))
            self.armado = True

    def _vira_robo(self):
        """while True com break/continue dentro de um if com sensor: a volta que já começou vira o laço do robô."""
        pai = _pilha[self.base - 1]
        laco = _b.Blk(2003, 35, _b.LOOP_PARAMS, '', label='01') if self.tem_break else _b.loop_forever()
        movidos = pai.blocos[self.inicio:]
        del pai.blocos[self.inicio:]
        laco.b1[:] = [_b.var_wn(self.sai, 0)] + movidos
        pai.blocos.append(laco)
        pai.ultimo_switch = None
        _pilha.insert(self.base, _Trecho(laco.b1))
        self.trechos.append(_Bloco(laco, laco.b1, condicao_no_fim=(lambda: ler(self.sai) == 2) if self.tem_break else None))
        self.robo = True

    def _sai(self, valor):
        if not self.robo:
            if not self._dentro_do_robo():
                return True                     # break/continue do Python: sai de verdade
            if self.sempre:
                self._vira_robo()
            else:
                self._arma()
        guardar(self.sai, valor)
        return False

    def sair(self):
        return self._sai(2)

    def pular(self):
        return self._sai(1)

    def seguindo(self):
        return ler(self.sai) == 0 if self.robo or self.armado else True

    def _fecha_guardas(self):
        while self.guardas:
            self.guardas.pop().__exit__(None, None, None)


class _Repeticao(_Saidas):
    """Um while do aluno. Com condição do robô vira se(cond) + repetir_ate(cond ao contrário)
    (o robô confere no fim de cada volta); com condição do Python, while comum."""
    def __init__(self, condicao, negar=False, tem_break=False, tem_continue=False, sempre=False):
        self.condicao, self.negar, self.sempre = condicao, negar, sempre
        self.tem_break, self.saidas = tem_break, tem_break or tem_continue
        self.robo = None            # None antes da 1a volta; depois True ou False
        self.trechos = []
        self._prepara_saidas()

    def volta(self):
        if self.robo is None:
            cond = None if self.sempre else _como_condicao(self.condicao(), self.negar)
            self.robo = cond is not None
            if not self.robo:
                return self._python()
            ate = lambda: _como_condicao(self.condicao(), not self.negar)
            if self.tem_break:                  # sai quando a condição acaba ou quando o break guardou 2
                ate_sem_break = ate
                ate = lambda: _ou(lambda: ler(self.sai) == 2, ate_sem_break)
            for faz in (lambda: se(cond), lambda: repetir_ate(ate)):
                bloco = faz()                   # um de cada vez: o repetir_ate fica dentro do se
                bloco.__enter__()
                self.trechos.append(bloco)
            if self.saidas:
                guardar(self.sai, 0)
            return True
        return False if self.robo else self._python()

    def _python(self):
        valor = self.condicao()
        continua = not valor if self.negar else bool(valor)
        if continua and self.saidas:
            self._comeca_volta_python()
        return continua

    def fim(self):
        while self.trechos:
            self.trechos.pop().__exit__(None, None, None)
        self._fecha_guardas()


class _LacoDoPython(_Saidas):
    """Um for do aluno com break/continue: continua repetindo no Python (enviar.py chama volta() no começo
    de cada volta e fim() depois do for)."""
    def __init__(self):
        self.robo = False
        self._prepara_saidas()

    def volta(self):
        self._comeca_volta_python()

    def fim(self):
        self._fecha_guardas()


_contador_logica = [0]


def _variavel_logica(prefixo='_logica'):
    _contador_logica[0] += 1
    return f'{prefixo}{_contador_logica[0]}'


def _e(*partes):
    """"a and b and ..." do aluno. Partes do Python funcionam como sempre; com partes do robô, o resultado
    vai para uma variável do robô (1 = verdadeiro) montada com um se dentro do outro."""
    valor = True
    for i, parte in enumerate(partes):
        valor = parte()
        cond = _como_condicao(valor)
        if cond is None:
            if not valor:
                return valor
            continue
        nome = _variavel_logica()
        guardar(nome, 0)

        def resto(j, cond):
            with se(cond):
                for k in range(j, len(partes)):
                    v = partes[k]()
                    c = _como_condicao(v)
                    if c is None:
                        if not v:
                            return
                        continue
                    return resto(k + 1, c)
                guardar(nome, 1)
        resto(i + 1, cond)
        return ler(nome) == 1
    return valor


def _ou(*partes):
    """"a or b or ..." do aluno, do mesmo jeito que o _e."""
    valor = False
    for i, parte in enumerate(partes):
        valor = parte()
        cond = _como_condicao(valor)
        if cond is None:
            if valor:
                return valor
            continue
        nome = _variavel_logica()
        guardar(nome, 0)

        def resto(j, cond):
            with se(cond):
                guardar(nome, 1)
            with senao():
                for k in range(j, len(partes)):
                    v = partes[k]()
                    c = _como_condicao(v)
                    if c is None:
                        if v:
                            guardar(nome, 1)
                            return
                        continue
                    return resto(k + 1, c)
        resto(i + 1, cond)
        return ler(nome) == 1
    return valor


def _nao_geral(valor):
    """"not x" do aluno: comparação do robô ao contrário, ou o not do Python."""
    cond = _como_condicao(valor, negar=True)
    return cond if cond is not None else not valor


def _numero_escolhido(v):
    if isinstance(v, (Valor, int, float)) and not isinstance(v, bool):
        return v
    raise TypeError('com uma condição do robô, o "a if ... else b" só escolhe números (o robô guarda o '
                    'resultado numa variável). Para textos ou comandos, use um if de várias linhas')


def _escolhe(condicao, sim, nao):
    """"a if c else b" do aluno. Com condição do Python, o de sempre; com condição do robô, o número
    escolhido vai para uma variável do robô (só a parte escolhida é lida, como no Python)."""
    valor = condicao()
    cond = _como_condicao(valor)
    if cond is None:
        return sim() if valor else nao()
    nome, partes = _variavel_logica('_escolha'), []
    with se(cond):
        partes.append(_numero_escolhido(sim()))
        guardar(nome, partes[-1])
    with senao():
        partes.append(_numero_escolhido(nao()))
        guardar(nome, partes[-1])
    resultado = ler(nome)
    resultado.cor = all(isinstance(p, Valor) and p.cor for p in partes)   # cor_vista(1) if ... else cor_vista(2)
    return resultado


def _extremo(args, menor):
    embutida = min if menor else max
    itens = args
    if len(args) == 1:
        try:
            itens = tuple(args[0])          # min([a, b, c])
        except TypeError:
            return embutida(*args)
    if not any(isinstance(v, Valor) for v in itens):
        return embutida(*args)
    itens = [v + 0 if isinstance(v, Valor) and v.byte else v for v in itens]     # leituras de 1 byte viram número
    nome = _variavel_logica('_menor' if menor else '_maior')
    guardar(nome, itens[0])
    for v in itens[1:]:
        atual = ler(nome)
        with se(v < atual if menor else v > atual):
            guardar(nome, v)
    return ler(nome)


def _minimo(*args):
    """min(...) do aluno: com leituras do robô, o robô compara um por um; senão, o min do Python."""
    return _extremo(args, True)


def _maximo(*args):
    """max(...) do aluno, como o _minimo."""
    return _extremo(args, False)


def _vezes(n):
    """"for _ in range(n)" do aluno quando a variável do for não é usada: vira o repetir(n) do robô,
    para o programa não ficar n vezes maior. Se o corpo não tiver comandos do robô, repete no Python."""
    if isinstance(n, bool) or not isinstance(n, int) or n < 1:
        yield from range(n)
        return
    bloco = repetir(n)
    bloco.__enter__()
    try:
        yield None
    except BaseException:
        bloco.__exit__(None, None, None)
        raise
    bloco.__exit__(None, None, None)
    if not bloco.bloco.b1:                          # só Python dentro: desfaz o bloco e repete do jeito normal
        _pilha[-1].blocos.remove(bloco.bloco)
        for _ in range(n - 1):
            yield None


# ---------------------------------------------------------------- ajustar um número pelos botões
# (os números dos botões ficam lá em cima, junto com a leitura do calibracao.py)


class _Ajustando:
    def __init__(self, nome, inicial, passo):
        self.nome, self.inicial, self.passo = nome, inicial, passo

    def __enter__(self):
        nome, passo = self.nome, self.passo
        guardar(nome, self.inicial)
        self.paralelo = ao_mesmo_tempo()
        self.paralelo.__enter__()
        with tarefa():                                      # os botões mudam o número, sem parar
            with para_sempre():
                for botao, conta in ((BOTAO_CIMA, passo), (BOTAO_BAIXO, -passo)):
                    with se(botao_apertado() == botao):
                        guardar(nome, ler(nome) + conta)
                        with repetir_ate(lambda: botao_apertado() == 0):     # espera soltar
                            pass
                mostrar(f'{nome[:5]}:', linha=3)
                mostrar(ler(nome), linha=3, x=_X_DO_VALOR, limpar=False)
                esperar(0.1)
        self.corpo = tarefa()
        self.corpo.__enter__()
        return self

    def __exit__(self, tipo_erro, *erro):
        self.corpo.__exit__(tipo_erro, *erro)
        return self.paralelo.__exit__(tipo_erro, *erro)


def ajustando(nome: str, inicial: float, passo: float):
    """Deixa ajustar um número com os botões da controladora enquanto o programa roda, sem reenviar:
    o botão de cima soma passo, o de baixo tira, e o valor aparece na linha 3 da tela. Ex.:
        with ajustando('kp', 0.4, 0.05):
            while True:
                ... motores(20 + erro * ler('kp'), 20 - erro * ler('kp'))
    Use ler('kp') no programa. Conferido no robô em 13/11/2026."""
    return _Ajustando(nome, inicial, passo)


class _Ajustes:
    def __init__(self, valores):
        if not 1 <= len(valores) <= 9:
            raise ValueError('ajustes(...) aceita de 1 a 9 números, ex.: ajustes(kp=(0.4, 0.05), vel=(25, 5))')
        self.valores = []
        for nome, par in valores.items():
            if not (isinstance(par, (tuple, list)) and len(par) == 2):
                raise ValueError(f'em ajustes(...), {nome} precisa de (valor inicial, passo), ex.: {nome}=(0.4, 0.05)')
            self.valores.append((nome, par[0], par[1]))

    def __enter__(self):
        n = len(self.valores)
        for nome, inicial, _ in self.valores:
            guardar(nome, inicial)
        guardar('ajsel', 0)                                 # qual número os botões de cima e de baixo mudam
        self.paralelo = ao_mesmo_tempo()
        self.paralelo.__enter__()
        with tarefa():
            with para_sempre():
                for botao, conta in ((BOTAO_DIREITA, 1), (BOTAO_ESQUERDA, n - 1)):     # n - 1: anda para trás
                    with se(botao_apertado() == botao):
                        guardar('ajsel', ler('ajsel') + conta)
                        with se(ler('ajsel') >= n):
                            guardar('ajsel', ler('ajsel') - n)
                        with repetir_ate(lambda: botao_apertado() == 0):
                            pass
                for i, (nome, _, passo) in enumerate(self.valores):
                    with se(ler('ajsel') == i):
                        for botao, conta in ((BOTAO_CIMA, passo), (BOTAO_BAIXO, -passo)):
                            with se(botao_apertado() == botao):
                                guardar(nome, ler(nome) + conta)
                                with repetir_ate(lambda: botao_apertado() == 0):
                                    pass
                        mostrar(f'{nome[:5]}:', linha=3)
                        mostrar(ler(nome), linha=3, x=_X_DO_VALOR, limpar=False)
                esperar(0.1)
        self.corpo = tarefa()
        self.corpo.__enter__()
        return self

    def __exit__(self, tipo_erro, *erro):
        self.corpo.__exit__(tipo_erro, *erro)
        return self.paralelo.__exit__(tipo_erro, *erro)


def ajustes(**valores: tuple):
    """Como o ajustando, mas para vários números: os botões da esquerda e da direita escolhem qual número
    mudar, e os de cima e de baixo mudam o escolhido. A linha 3 da tela mostra o nome e o valor. Ex.:
        with ajustes(kp=(0.4, 0.05), vel=(25, 5)):
            while True:
                erro = luz_refletida(1) - luz_refletida(2)
                motores(ler('vel') + erro * ler('kp'), ler('vel') - erro * ler('kp'))
    Bom para acertar o seguidor na arena entre uma rodada e outra, sem cabo. Os valores voltam ao inicial
    quando o programa recomeça: anote o que funcionou e passe para o programa.
    No robô do lab, em 13/11/2026, os botões de cima e de baixo não mudaram o número: em investigação.
    Até lá, use um ajustando(...) para o número mais importante."""
    return _Ajustes(valores)


# ---------------------------------------------------------------- velocidade do laço

class _MedirLaco:
    def __init__(self, segundos):
        if not 1 <= segundos <= 60:
            raise ValueError('medir_laco(segundos) mede de 1 a 60 segundos, ex.: medir_laco(5)')
        self.segundos = segundos

    def __enter__(self):
        guardar('mvoltas', 0)
        guardar('mfim', 0)
        self.paralelo = ao_mesmo_tempo()
        self.paralelo.__enter__()
        with tarefa():                                      # o relógio: avisa o laço quando o tempo acaba
            esperar(self.segundos)
            guardar('mfim', 1)
        self.tarefa = tarefa()
        self.tarefa.__enter__()
        self.laco = repetir_ate(lambda: ler('mfim') == 1)
        self.laco.__enter__()
        return self

    def __exit__(self, tipo_erro, *erro):
        if tipo_erro is None:
            guardar('mvoltas', ler('mvoltas') + 1)
        self.laco.__exit__(tipo_erro, *erro)
        self.tarefa.__exit__(tipo_erro, *erro)
        resultado = self.paralelo.__exit__(tipo_erro, *erro)
        if tipo_erro is None:
            parar()
            mostrar('Voltas/s:')
            mostrar(ler('mvoltas') / self.segundos, linha=2)
            esperar(20)
        return resultado


def medir_laco(segundos: float = 5):
    """Repete o que estiver dentro durante alguns segundos e depois mostra na tela quantas voltas por segundo
    deu. Ponha dentro o corpo do seu laço (sem o while True) para saber se ele está rápido:
        with medir_laco():
            erro = luz_refletida(1) - luz_refletida(2)
            motores(25 + erro * 0.4, 25 - erro * 0.4)
    Mais voltas por segundo = o robô corrige mais vezes e pode andar mais rápido sem perder a linha.
    Compare: tire ou ponha uma leitura, um mostrar(...), um painel(...), e veja quanto cada coisa custa.
    A conta das voltas também gasta um pouquinho: o laço de verdade é um pouco mais rápido que o número.
    Funciona no simulador, mas no robô do lab, em 13/11/2026, o robô não andou: em investigação."""
    return _MedirLaco(segundos)


# ---------------------------------------------------------------- calibração na largada

def calibrar_na_largada(*portas: PortaSensor, giro: float = 0.5, potencia: float = 20):
    """Mede o preto e o branco na própria pista, antes de sair: o robô gira devagar para um lado e para o
    outro sobre a linha, guarda a menor e a maior luz de cada sensor e calcula o limite (o meio entre as
    duas). A luz do lugar da prova nunca é a do laboratório: assim o robô se acerta sozinho. Ex.:
        calibrar_na_largada(1, 2)          # robô parado em cima da linha, sensores dos dois lados dela
        while True:
            if luz_refletida(1) < limite_medido(1): ...
    giro: quanto tempo gira para cada lado (aumente se os sensores não passarem pela linha).
    Se um sensor não viu diferença (não passou pela linha), fica o limite do calibracao.py.
    No fim mostra os limites na tela. Guarda nas variáveis min1, max1, lim1 (e min2...) do robô."""
    portas = portas or (1, 2)
    for p in portas:
        _sensor(p)
        guardar(f'min{p}', 100)
        guardar(f'max{p}', 0)
    voltas = max(1, round(giro / 0.02))
    for esq, dir_, vezes in ((-potencia, potencia, 1), (potencia, -potencia, 2), (-potencia, potencia, 1)):
        motores(esq, dir_)
        with repetir(voltas * vezes):
            for p in portas:
                luz = luz_refletida(p)
                with se(luz < ler(f'min{p}')):
                    guardar(f'min{p}', luz)
                with se(luz > ler(f'max{p}')):
                    guardar(f'max{p}', luz)
            esperar(0.02)
    parar()
    for p in portas:
        guardar(f'lim{p}', (ler(f'min{p}') + ler(f'max{p}')) / 2)
        if p in _PRETO and p in _BRANCO:
            with se(ler(f'max{p}') - ler(f'min{p}') < 20):         # não passou pela linha
                guardar(f'lim{p}', limite(p))
    painel(**{f'lim{p}': ler(f'lim{p}') for p in portas[:3]})
    bip()


def limite_medido(porta: PortaSensor) -> Valor:
    """O limite entre o preto e o branco que o calibrar_na_largada mediu para o sensor (variável lim1...)."""
    _sensor(porta)
    return ler(f'lim{porta}')
