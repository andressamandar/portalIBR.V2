from flask import Blueprint, request, jsonify

from database.mongo import db

from repositories.escalas_repository import (
    EscalasRepository
)

from services.disponibilidades_service import (
    buscar_disponibilidade_integrante_service,
    listar_disponibilidades_service,
    listar_disponiveis_por_data_service,
    salvar_disponibilidade_service,
    listar_disponibilidades_limitadas_service,
    listar_nao_escalados_mes_service,
    alterar_disponibilidade_lideranca_service,
    listar_preenchimento_mes_service
)

from middlewares.auth_middleware import (
    require_permission
)


disponibilidades_bp = Blueprint(
    "disponibilidades",
    __name__,
    url_prefix="/api/disponibilidades"
)


@disponibilidades_bp.route(
    "/datas-disponiveis",
    methods=["GET"]
)
def listar_datas_disponiveis():

    ministerio = request.args.get(
        "ministerio"
    )

    if not ministerio:
        return jsonify({
            "success": False,
            "message": (
                "Ministério é obrigatório."
            )
        }), 400

    filtro = {
        "ministerio":
            ministerio,

        "ativo":
            True
    }

    documentos_datas = list(
        db.datas_escala
        .find(
            filtro
        )
        .sort(
            "data",
            1
        )
    )

    ids_datas = [
        str(
            documento["_id"]
        )

        for documento
        in documentos_datas
    ]

    escalas = (
        EscalasRepository
        .listar_por_datas(
            ids_datas,
            ministerio
        )
    )

    ids_com_escala = {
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

    datas = []

    for documento in documentos_datas:

        data_id = str(
            documento["_id"]
        )

        datas.append({

            "_id":
                data_id,

            "data":
                documento.get(
                    "data"
                ),

            "tipo":
                documento.get(
                    "tipo"
                ),

            "nome_evento":
                documento.get(
                    "nome_evento"
                ),

            "escala_criada":
                data_id
                in ids_com_escala
        })

    return jsonify({
        "success": True,
        "data": datas
    })


@disponibilidades_bp.route(
    "",
    methods=["GET"]
)
def listar_disponibilidades():

    return (
        listar_disponibilidades_service(
            ministerio=
                request.args.get(
                    "ministerio"
                )
        )
    )


@disponibilidades_bp.route(
    "",
    methods=["POST"]
)
def salvar_disponibilidade():

    return (
        salvar_disponibilidade_service(
            request.get_json(
                silent=True
            )
            or {}
        )
    )


@disponibilidades_bp.route(
    "/integrante/<integrante_id>",
    methods=["GET"]
)
def buscar_disponibilidade(
    integrante_id
):

    return (
        buscar_disponibilidade_integrante_service(
            integrante_id=
                integrante_id,

            ministerio=
                request.args.get(
                    "ministerio"
                )
        )
    )


@disponibilidades_bp.route(
    "/data/<data_id>/disponiveis",
    methods=["GET"]
)
def listar_disponiveis_por_data(
    data_id
):

    return (
        listar_disponiveis_por_data_service(
            data_id=
                data_id,

            ministerio=
                request.args.get(
                    "ministerio"
                )
        )
    )


@disponibilidades_bp.route(
    "/preenchimento",
    methods=["GET"]
)
def visualizar_preenchimento():

    return (
        listar_preenchimento_mes_service(
            ministerio=
                request.args.get(
                    "ministerio"
                ),

            mes=
                request.args.get(
                    "mes"
                )
        )
    )

@disponibilidades_bp.route(
    "/limitadas",
    methods=["GET"]
)
def disponibilidades_limitadas():

    return (
        listar_disponibilidades_limitadas_service(
            ministerio=
                request.args.get(
                    "ministerio"
                ),

            mes=
                request.args.get(
                    "mes"
                )
        )
    )


@disponibilidades_bp.route(
    "/nao-escalados-mes",
    methods=["GET"]
)
def nao_escalados_mes():

    return (
        listar_nao_escalados_mes_service(
            ministerio=
                request.args.get(
                    "ministerio"
                ),

            mes=
                request.args.get(
                    "mes"
                )
        )
    )


@disponibilidades_bp.route(
    "/lideranca",
    methods=["PUT"]
)
@require_permission(
    "alterar_disponibilidade"
)
def alterar_disponibilidade_lideranca():

    return (
        alterar_disponibilidade_lideranca_service(
            data=(
                request.get_json(
                    silent=True
                )
                or {}
            ),

            usuario=
                request.usuario
        )
    )