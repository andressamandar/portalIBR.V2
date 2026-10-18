from datetime import datetime, timezone
from calendar import monthrange
from zoneinfo import ZoneInfo
from database.mongo import db

from repositories.datas_repository import (
    DatasRepository
)

from repositories.disponibilidades_repository import (
    DisponibilidadesRepository
)

from repositories.escalas_repository import (
    EscalasRepository
)

from schemas.disponibilidade_schema import (
    DisponibilidadeSchema
)

from services.notificacoes_service import (
    NotificacoesService
)

from utils.exceptions import AppError
from utils.logger import logger
from utils.responses import error, success


def _serialize_disponibilidade(
    documento
):
    if not documento:
        return None

    return {
        "_id": str(
            documento["_id"]
        ),

        "integrante_id":
            documento.get(
                "integrante_id"
            ),

        "integrante_nome":
            documento.get(
                "integrante_nome"
            ),

        "ministerio":
            documento.get(
                "ministerio"
            ),

        "disponibilidades":
            documento.get(
                "disponibilidades",
                []
            ),

        "data_preenchimento": (
            documento.get(
                "data_preenchimento"
            ).isoformat()

            if documento.get(
                "data_preenchimento"
            )

            else None
        )
    }


def _obter_perfil_lideranca(
    ministerio
):
    if ministerio == "Louvor":
        return "lideranca_louvor"

    if ministerio == "Midia":
        return "lideranca_midia"

    return None

def _obter_intervalo_mes(
    mes=None
):

    if mes:

        partes = mes.split(
            "-"
        )

        if (
            len(partes) != 2
            or len(partes[0]) != 4
            or len(partes[1]) != 2
        ):
            raise AppError(
                "Mês inválido.",
                400
            )

        try:

            ano = int(
                partes[0]
            )

            numero_mes = int(
                partes[1]
            )

        except ValueError:

            raise AppError(
                "Mês inválido.",
                400
            )

        if (
            numero_mes < 1
            or numero_mes > 12
        ):
            raise AppError(
                "Mês inválido.",
                400
            )

    else:

        fuso_brasilia = ZoneInfo(
            "America/Sao_Paulo"
        )

        agora = datetime.now(
            fuso_brasilia
        )

        ano = agora.year

        numero_mes = agora.month


    ultimo_dia = monthrange(
        ano,
        numero_mes
    )[1]


    data_inicio = (
        f"{ano}-"
        f"{numero_mes:02d}-01"
    )


    data_fim = (
        f"{ano}-"
        f"{numero_mes:02d}-"
        f"{ultimo_dia:02d}"
    )


    return (
        data_inicio,
        data_fim
    )

def _validar_datas_bloqueadas(
    dados,
    disponibilidade_anterior
):

    disponibilidades_anteriores = {}

    if disponibilidade_anterior:

        disponibilidades_anteriores = {

            item.get(
                "data_id"
            ):
                item

            for item
            in disponibilidade_anterior.get(
                "disponibilidades",
                []
            )
        }


    itens = dados.get(
        "disponibilidades",
        []
    )


    ids_datas = [

        item.get(
            "data_id"
        )

        for item
        in itens

        if item.get(
            "data_id"
        )
    ]


    escalas = (
        EscalasRepository
        .listar_por_datas(
            ids_datas,
            dados.get(
                "ministerio"
            )
        )
    )


    ids_datas_com_escala = {

        str(
            escala.get(
                "data_id"
            )
        )

        for escala
        in escalas

        if escala.get(
            "data_id"
        )
    }


    for item in itens:

        data_id = item.get(
            "data_id"
        )


        if not data_id:
            continue


        data_escala = (
            DatasRepository
            .buscar_por_id(
                data_id
            )
        )


        if not data_escala:

            raise AppError(
                "Data não encontrada.",
                404
            )


        if (
            data_escala.get(
                "ministerio"
            )
            != dados.get(
                "ministerio"
            )
        ):

            raise AppError(
                (
                    "A data não pertence "
                    "ao ministério informado."
                ),
                400
            )


        if (
            str(
                data_id
            )
            not in ids_datas_com_escala
        ):
            continue


        disponibilidade_anterior_item = (
            disponibilidades_anteriores
            .get(
                data_id
            )
        )


        if (
            disponibilidade_anterior_item
            is None
        ):

            raise AppError(
                (
                    "Escala para essa data "
                    "já criada. Para alterações, "
                    "informe a liderança."
                ),
                400
            )


        valor_anterior = (
            disponibilidade_anterior_item
            .get(
                "disponivel"
            )
        )


        novo_valor = item.get(
            "disponivel"
        )


        if (
            valor_anterior
            != novo_valor
        ):

            raise AppError(
                (
                    "Escala para essa data "
                    "já criada. Para alterações, "
                    "informe a liderança."
                ),
                400
            )


def _criar_notificacao_disponibilidade(
    disponibilidade,
    era_nova
):

    if not disponibilidade:
        return


    ministerio = disponibilidade.get(
        "ministerio"
    )


    integrante_nome = disponibilidade.get(
        "integrante_nome"
    )


    perfil_lideranca = (
        _obter_perfil_lideranca(
            ministerio
        )
    )


    if not perfil_lideranca:
        return


    if era_nova:

        tipo = (
            "disponibilidade_salva"
        )

        titulo = (
            "Disponibilidade salva"
        )

        mensagem = (
            f"{integrante_nome} salvou "
            f"sua disponibilidade no "
            f"{ministerio}."
        )

    else:

        tipo = (
            "disponibilidade_alterada"
        )

        titulo = (
            "Disponibilidade alterada"
        )

        mensagem = (
            f"{integrante_nome} alterou "
            f"sua disponibilidade no "
            f"{ministerio}."
        )


    try:

        NotificacoesService.criar(

            tipo=
                tipo,

            titulo=
                titulo,

            mensagem=
                mensagem,

            ministerio=
                ministerio,

            destinatario_perfil=(
                perfil_lideranca
            ),

            referencia_tipo=(
                "disponibilidade"
            ),

            referencia_id=(
                disponibilidade["_id"]
            )
        )


    except Exception:

        logger.exception(
            (
                "Erro ao criar notificação "
                "de disponibilidade"
            )
        )


def salvar_disponibilidade_service(
    data
):

    try:

        dados = (
            DisponibilidadeSchema
            .validar(
                data
            )
        )


        disponibilidade_anterior = (
            DisponibilidadesRepository
            .buscar_por_integrante_e_ministerio(

                integrante_id=
                    dados[
                        "integrante_id"
                    ],

                ministerio=
                    dados[
                        "ministerio"
                    ]
            )
        )


        era_nova = (
            disponibilidade_anterior
            is None
        )


        _validar_datas_bloqueadas(
            dados,
            disponibilidade_anterior
        )


        dados[
            "data_preenchimento"
        ] = (
            datetime.now(
                timezone.utc
            )
        )


        (
            DisponibilidadesRepository
            .salvar_ou_atualizar(

                integrante_id=
                    dados[
                        "integrante_id"
                    ],

                ministerio=
                    dados[
                        "ministerio"
                    ],

                dados=
                    dados
            )
        )


        disponibilidade = (
            DisponibilidadesRepository
            .buscar_por_integrante_e_ministerio(

                integrante_id=
                    dados[
                        "integrante_id"
                    ],

                ministerio=
                    dados[
                        "ministerio"
                    ]
            )
        )


        _criar_notificacao_disponibilidade(
            disponibilidade,
            era_nova
        )


        return success(

            data=(
                _serialize_disponibilidade(
                    disponibilidade
                )
            ),

            message=(
                "Disponibilidade salva "
                "com sucesso."
            )
        )


    except AppError as e:

        return error(
            e.message,
            e.status
        )


    except Exception as e:

        logger.exception(
            (
                "Erro ao salvar "
                "disponibilidade"
            )
        )

        return error(
            str(e),
            500
        )


def buscar_disponibilidade_integrante_service(
    integrante_id,
    ministerio
):

    try:

        if not ministerio:

            return error(
                "Ministério é obrigatório.",
                400
            )


        disponibilidade = (
            DisponibilidadesRepository
            .buscar_por_integrante_e_ministerio(

                integrante_id=
                    integrante_id,

                ministerio=
                    ministerio
            )
        )


        if not disponibilidade:

            return success(
                data=None
            )


        return success(
            data=(
                _serialize_disponibilidade(
                    disponibilidade
                )
            )
        )


    except Exception as e:

        logger.exception(
            (
                "Erro ao buscar "
                "disponibilidade do integrante"
            )
        )

        return error(
            str(e),
            500
        )


def listar_disponiveis_por_data_service(
    data_id,
    ministerio
):

    try:

        if not data_id:

            return error(
                "Data é obrigatória.",
                400
            )


        if not ministerio:

            return error(
                "Ministério é obrigatório.",
                400
            )


        documentos = list(
            DisponibilidadesRepository
            .listar_disponiveis_por_data(

                data_id=
                    data_id,

                ministerio=
                    ministerio
            )
        )


        integrantes = [

            {
                "integrante_id":
                    documento.get(
                        "integrante_id"
                    ),

                "integrante_nome":
                    documento.get(
                        "integrante_nome"
                    )
            }

            for documento
            in documentos
        ]


        return success(

            data=
                integrantes,

            total=
                len(
                    integrantes
                )
        )


    except Exception as e:

        logger.exception(
            (
                "Erro ao listar integrantes "
                "disponíveis por data"
            )
        )

        return error(
            str(e),
            500
        )


def listar_disponibilidades_service(
    ministerio
):

    try:

        if not ministerio:

            return error(
                "Ministério é obrigatório.",
                400
            )


        documentos = list(
            DisponibilidadesRepository
            .listar_por_ministerio(
                ministerio
            )
        )


        disponibilidades = [

            _serialize_disponibilidade(
                documento
            )

            for documento
            in documentos
        ]


        return success(

            data=
                disponibilidades,

            total=
                len(
                    disponibilidades
                )
        )


    except Exception as e:

        logger.exception(
            (
                "Erro ao listar "
                "disponibilidades"
            )
        )

        return error(
            str(e),
            500
        )


def listar_disponibilidades_limitadas_service(
    ministerio,
    mes=None
):

    try:

        if not ministerio:

            return error(
                "Ministério é obrigatório.",
                400
            )


        (
            data_inicio,
            data_fim
        ) = _obter_intervalo_mes(
            mes
        )


        datas_mes = (
            DisponibilidadesRepository
            .listar_datas_mes(

                ministerio,
                data_inicio,
                data_fim
            )
        )


        ids_datas_mes = {

            str(
                data["_id"]
            )

            for data
            in datas_mes
        }


        documentos = list(
            DisponibilidadesRepository
            .listar_por_ministerio(
                ministerio
            )
        )


        resultado = []


        for documento in documentos:

            datas_disponiveis = [

                item.get(
                    "data"
                )

                for item
                in documento.get(
                    "disponibilidades",
                    []
                )

                if (
                    item.get(
                        "data_id"
                    )
                    in ids_datas_mes

                    and item.get(
                        "disponivel"
                    )
                    is True
                )
            ]


            if (
                len(
                    datas_disponiveis
                )
                <= 1
            ):

                resultado.append({

                    "nome":
                        documento.get(
                            "integrante_nome"
                        ),

                    "datas":
                        datas_disponiveis
                })


        resultado.sort(

            key=lambda item:
                (
                    item.get(
                        "nome"
                    )
                    or ""
                ).casefold()
        )


        return success(

            data=
                resultado,

            total=
                len(
                    resultado
                )
        )


    except Exception as e:

        logger.exception(
            (
                "Erro ao listar "
                "disponibilidades limitadas"
            )
        )

        return error(
            str(e),
            500
        )


def listar_nao_escalados_mes_service(
    ministerio,
    mes=None
):

    try:

        if not ministerio:

            return error(
                "Ministério é obrigatório.",
                400
            )


        (
            data_inicio,
            data_fim
        ) = _obter_intervalo_mes(
            mes
        )


        datas_mes = (
            DisponibilidadesRepository
            .listar_datas_mes(

                ministerio,
                data_inicio,
                data_fim
            )
        )


        ids_datas_mes = [

            str(
                data["_id"]
            )

            for data
            in datas_mes
        ]


        if not ids_datas_mes:

            return success(
                data=[],
                total=0
            )


        documentos = list(
            DisponibilidadesRepository
            .listar_por_ministerio(
                ministerio
            )
        )


        escalas = (
            EscalasRepository
            .listar_por_datas(

                ids_datas_mes,
                ministerio
            )
        )


        integrantes_escalados = (
            set()
        )


        for escala in escalas:

            funcoes = escala.get(
                "funcoes",
                {}
            )


            for integrantes in (
                funcoes.values()
            ):

                for integrante in integrantes:

                    if isinstance(
                        integrante,
                        dict
                    ):

                        integrante_id = (
                            integrante.get(
                                "id"
                            )
                        )

                    else:

                        integrante_id = (
                            integrante
                        )


                    if integrante_id:

                        integrantes_escalados.add(
                            str(
                                integrante_id
                            )
                        )


        ids_datas_mes_set = set(
            ids_datas_mes
        )


        resultado = []


        for documento in documentos:

            integrante_id = str(
                documento.get(
                    "integrante_id",
                    ""
                )
            )


            datas_disponiveis = [

                item.get(
                    "data"
                )

                for item
                in documento.get(
                    "disponibilidades",
                    []
                )

                if (
                    item.get(
                        "data_id"
                    )
                    in ids_datas_mes_set

                    and item.get(
                        "disponivel"
                    )
                    is True
                )
            ]


            if not datas_disponiveis:
                continue


            if (
                integrante_id
                in integrantes_escalados
            ):
                continue


            resultado.append({

                "integrante_id":
                    integrante_id,

                "nome":
                    documento.get(
                        "integrante_nome"
                    ),

                "datas":
                    datas_disponiveis
            })


        resultado.sort(

            key=lambda item:
                (
                    item.get(
                        "nome"
                    )
                    or ""
                ).casefold()
        )


        return success(

            data=
                resultado,

            total=
                len(
                    resultado
                )
        )


    except Exception as e:

        logger.exception(
            (
                "Erro ao listar integrantes "
                "não escalados no mês"
            )
        )

        return error(
            str(e),
            500
        )


def alterar_disponibilidade_lideranca_service(
    data,
    usuario
):

    try:

        integrante_id = data.get(
            "integrante_id"
        )


        ministerio = data.get(
            "ministerio"
        )


        data_id = data.get(
            "data_id"
        )


        if not integrante_id:

            raise AppError(
                "Integrante é obrigatório.",
                400
            )


        if not ministerio:

            raise AppError(
                "Ministério é obrigatório.",
                400
            )


        if not data_id:

            raise AppError(
                "Data é obrigatória.",
                400
            )


        if (
            "disponivel"
            not in data

            or not isinstance(
                data.get(
                    "disponivel"
                ),
                bool
            )
        ):

            raise AppError(
                (
                    "Informe se o integrante "
                    "está disponível."
                ),
                400
            )


        perfil_esperado = (
            _obter_perfil_lideranca(
                ministerio
            )
        )


        if (
            not perfil_esperado

            or usuario.get(
                "perfil"
            )
            != perfil_esperado
        ):

            raise AppError(
                (
                    "Você não possui permissão "
                    "para alterar a disponibilidade "
                    "deste ministério."
                ),
                403
            )


        data_escala = (
            DatasRepository
            .buscar_por_id(
                data_id
            )
        )


        if not data_escala:

            raise AppError(
                "Data não encontrada.",
                404
            )


        if (
            data_escala.get(
                "ministerio"
            )
            != ministerio
        ):

            raise AppError(
                (
                    "A data não pertence "
                    "ao ministério informado."
                ),
                400
            )


        if not data_escala.get(
            "ativo",
            True
        ):

            raise AppError(
                "Esta data não está ativa.",
                400
            )


        integrantes = (
            EscalasRepository
            .buscar_integrantes_por_ids(
                [
                    integrante_id
                ]
            )
        )


        if not integrantes:

            raise AppError(
                "Integrante não encontrado.",
                404
            )


        integrante = (
            integrantes[0]
        )


        if not integrante.get(
            "ativo",
            True
        ):

            raise AppError(
                "Integrante inativo.",
                400
            )


        if (
            ministerio
            not in integrante.get(
                "ministerios",
                []
            )
        ):

            raise AppError(
                (
                    "O integrante não pertence "
                    "a este ministério."
                ),
                400
            )


        disponibilidade_anterior = (
            DisponibilidadesRepository
            .buscar_por_integrante_e_ministerio(

                integrante_id=
                    integrante_id,

                ministerio=
                    ministerio
            )
        )


        disponibilidades = []


        if disponibilidade_anterior:

            disponibilidades = [

                dict(
                    item
                )

                for item
                in disponibilidade_anterior.get(
                    "disponibilidades",
                    []
                )
            ]


        encontrou_data = False


        for item in disponibilidades:

            if (
                item.get(
                    "data_id"
                )
                != data_id
            ):
                continue


            item[
                "data"
            ] = (
                data_escala.get(
                    "data"
                )
            )


            item[
                "disponivel"
            ] = (
                data.get(
                    "disponivel"
                )
            )


            encontrou_data = (
                True
            )

            break


        if not encontrou_data:

            disponibilidades.append({

                "data_id":
                    data_id,

                "data":
                    data_escala.get(
                        "data"
                    ),

                "disponivel":
                    data.get(
                        "disponivel"
                    )
            })


        dados_atualizacao = {

            "integrante_id":
                integrante_id,

            "integrante_nome":
                integrante.get(
                    "nome"
                ),

            "ministerio":
                ministerio,

            "disponibilidades":
                disponibilidades
        }


        (
            DisponibilidadesRepository
            .salvar_ou_atualizar(

                integrante_id=
                    integrante_id,

                ministerio=
                    ministerio,

                dados=
                    dados_atualizacao
            )
        )


        disponibilidade = (
            DisponibilidadesRepository
            .buscar_por_integrante_e_ministerio(

                integrante_id=
                    integrante_id,

                ministerio=
                    ministerio
            )
        )


        return success(

            data=(
                _serialize_disponibilidade(
                    disponibilidade
                )
            ),

            message=(
                "Disponibilidade alterada "
                "com sucesso."
            )
        )


    except AppError as e:

        return error(
            e.message,
            e.status
        )


    except Exception as e:

        logger.exception(
            (
                "Erro ao alterar "
                "disponibilidade pela liderança"
            )
        )

        return error(
            str(e),
            500
        )
        
def listar_preenchimento_mes_service(
    ministerio,
    mes=None
):

    try:

        if not ministerio:

            return error(
                "Ministério é obrigatório.",
                400
            )


        (
            data_inicio,
            data_fim
        ) = _obter_intervalo_mes(
            mes
        )


        datas_mes = (
            DisponibilidadesRepository
            .listar_datas_mes(
                ministerio,
                data_inicio,
                data_fim
            )
        )


        ids_datas_mes = {
            str(
                data["_id"]
            )

            for data
            in datas_mes
        }


        total_datas = len(
            ids_datas_mes
        )


        integrantes = list(
            db.integrantes
            .find({
                "ministerios":
                    ministerio,

                "ativo":
                    True
            })
            .sort(
                "nome",
                1
            )
        )


        documentos = list(
            DisponibilidadesRepository
            .listar_por_ministerio(
                ministerio
            )
        )


        disponibilidades_por_integrante = {

            str(
                documento.get(
                    "integrante_id"
                )
            ):
                documento

            for documento
            in documentos
        }


        resultado = []


        for integrante in integrantes:

            integrante_id = str(
                integrante["_id"]
            )


            documento = (
                disponibilidades_por_integrante
                .get(
                    integrante_id
                )
            )


            datas_preenchidas = set()


            if documento:

                for item in documento.get(
                    "disponibilidades",
                    []
                ):

                    data_id = item.get(
                        "data_id"
                    )


                    if (
                        data_id
                        in ids_datas_mes
                    ):

                        datas_preenchidas.add(
                            data_id
                        )


            quantidade_preenchida = len(
                datas_preenchidas
            )


            if (
                total_datas > 0
                and quantidade_preenchida
                == total_datas
            ):

                status = (
                    "preenchido"
                )

            elif (
                quantidade_preenchida > 0
            ):

                status = (
                    "parcial"
                )

            else:

                status = (
                    "nao_preencheu"
                )


            resultado.append({

                "integrante_id":
                    integrante_id,

                "nome":
                    integrante.get(
                        "nome"
                    ),

                "preencheu":
                    status
                    == "preenchido",

                "status":
                    status,

                "datas_preenchidas":
                    quantidade_preenchida,

                "total_datas":
                    total_datas
            })


        return success(
            data=
                resultado,

            total=
                len(
                    resultado
                )
        )


    except AppError as e:

        return error(
            e.message,
            e.status
        )


    except Exception as e:

        logger.exception(
            "Erro ao listar preenchimento."
        )

        return error(
            str(e),
            500
        )