import {
  Component,
  inject,
  OnInit
} from '@angular/core';

import {
  FormsModule
} from '@angular/forms';

import {
  Router
} from '@angular/router';

import {
  forkJoin
} from 'rxjs';

import {
  DisponibilidadeIntegrante,
  DisponibilidadeLimitada,
  DisponibilidadesService,
  IntegranteNaoEscalado
} from '../../../../core/services/disponibilidades.service';

import {
  Integrante,
  IntegrantesService
} from '../../../../core/services/integrantes.service';

import {
  PortalSnackbarService
} from '../../../../core/services/portal-snackbar.service';

import {
  PortalButtonComponent
} from '../../../../shared/components/ui/portal-button/portal-button.component';

import {
  PortalLoadingComponent
} from '../../../../shared/components/ui/portal-loading/portal-loading.component';

import {
  PortalEmptyStateComponent
} from '../../../../shared/components/ui/portal-empty-state/portal-empty-state.component';

import {
  PortalSelectComponent,
  PortalSelectOption
} from '../../../../shared/components/ui/portal-select/portal-select.component';


interface ColunaData {
  id: string;

  data: string;

  descricao: string;
}


interface LinhaDisponibilidade {
  integranteId: string;

  nome: string;

  disponibilidades: {
    [dataId: string]:
      boolean | null;
  };
}


interface MesDisponibilidadeOption
  extends PortalSelectOption {

  id: string;

  nome: string;
}


@Component({
  selector:
    'app-visualizar-disponibilidades',

  standalone:
    true,

  imports: [
    FormsModule,
    PortalButtonComponent,
    PortalLoadingComponent,
    PortalEmptyStateComponent,
    PortalSelectComponent
  ],

  templateUrl:
    './visualizar-disponibilidades.component.html',

  styleUrl:
    './visualizar-disponibilidades.component.scss'
})
export class VisualizarDisponibilidadesComponent
  implements OnInit {

  private readonly router =
    inject(Router);

  private readonly disponibilidadesService =
    inject(
      DisponibilidadesService
    );

  private readonly integrantesService =
    inject(
      IntegrantesService
    );

  private readonly snackbar =
    inject(
      PortalSnackbarService
    );


  carregando =
    false;


  carregandoIndicadores =
    false;


  datas:
    ColunaData[] = [];


  private todasDatas:
    ColunaData[] = [];


  linhas:
    LinhaDisponibilidade[] = [];


  private integrantes:
    Integrante[] = [];


  private disponibilidades:
    DisponibilidadeIntegrante[] = [];


  disponibilidadesLimitadas:
    DisponibilidadeLimitada[] = [];


  integrantesNaoEscalados:
    IntegranteNaoEscalado[] = [];


  mesesOpcoes:
    MesDisponibilidadeOption[] = [];


  mesSelecionado:
    MesDisponibilidadeOption | null = null;


  ngOnInit(): void {

    this.carregarDados();

  }


  private carregarDados(): void {

    this.carregando =
      true;


    forkJoin({

      datas:
        this.disponibilidadesService
          .listarDatasDisponiveis(
            'Midia'
          ),

      integrantes:
        this.integrantesService
          .listar(
            'Midia'
          ),

      disponibilidades:
        this.disponibilidadesService
          .listar(
            'Midia'
          )

    }).subscribe({

      next: response => {

        this.todasDatas =
          response.datas.data

            .map(
              data => ({

                id:
                  data._id,

                data:
                  data.data,

                descricao:
                  data.tipo ===
                    'Outros'
                    ? data.nome_evento
                      ??
                      'Evento'
                    : data.tipo

              })
            )

            .sort(
              (a, b) =>
                a.data.localeCompare(
                  b.data
                )
            );


        this.integrantes =
          response.integrantes.data;


        this.disponibilidades =
          response.disponibilidades.data;


        this.montarMesesDisponiveis();


        this.aplicarMesSelecionado();


        this.carregando =
          false;


        this.carregarIndicadoresMes();

      },


      error: erro => {

        this.carregando =
          false;


        const mensagem =
          erro?.error?.message
          ??
          'Não foi possível carregar as disponibilidades.';


        this.snackbar.error(
          mensagem
        );

      }

    });

  }


  private montarMesesDisponiveis():
    void {

    const mesAtual =
      this.obterMesAtual();


    const meses =
      new Set<string>();


    this.todasDatas.forEach(
      data => {

        const mes =
          data.data.substring(
            0,
            7
          );


        if (
          mes >= mesAtual
        ) {

          meses.add(
            mes
          );

        }

      }
    );


    this.mesesOpcoes =
      Array.from(
        meses
      )

        .sort()

        .map(
          mes => ({

            id:
              mes,

            nome:
              this.formatarMes(
                mes
              )

          })
        );


    if (
      this.mesesOpcoes.length === 0
    ) {

      this.mesSelecionado =
        null;

      return;

    }


    const mesSelecionadoAnterior =
      this.mesSelecionado?.id;


    if (
      mesSelecionadoAnterior
    ) {

      const opcaoExistente =
        this.mesesOpcoes.find(
          item =>
            item.id ===
            mesSelecionadoAnterior
        );


      if (
        opcaoExistente
      ) {

        this.mesSelecionado =
          opcaoExistente;

        return;

      }

    }


    this.mesSelecionado =
      this.mesesOpcoes.find(
        item =>
          item.id ===
          mesAtual
      )
      ??
      this.mesesOpcoes[0];

  }


  selecionarMes(): void {

    this.aplicarMesSelecionado();


    this.carregarIndicadoresMes();

  }


  private aplicarMesSelecionado():
    void {

    if (
      !this.mesSelecionado
    ) {

      this.datas =
        [];

      this.linhas =
        [];

      return;

    }


    this.datas =
      this.todasDatas

        .filter(
          data =>
            data.data.startsWith(
              this.mesSelecionado!.id
            )
        )

        .sort(
          (a, b) =>
            a.data.localeCompare(
              b.data
            )
        );


    this.montarTabela(
      this.integrantes,
      this.disponibilidades
    );

  }


  private carregarIndicadoresMes():
    void {

    if (
      !this.mesSelecionado
    ) {

      this.disponibilidadesLimitadas =
        [];

      this.integrantesNaoEscalados =
        [];

      return;

    }


    this.carregandoIndicadores =
      true;


    forkJoin({

      limitadas:
        this.disponibilidadesService
          .listarLimitadas(
            'Midia',
            this.mesSelecionado.id
          ),

      naoEscalados:
        this.disponibilidadesService
          .listarNaoEscaladosMes(
            'Midia',
            this.mesSelecionado.id
          )

    }).subscribe({

      next: response => {

        this.disponibilidadesLimitadas =
          response.limitadas.data;


        this.integrantesNaoEscalados =
          response.naoEscalados.data;


        this.carregandoIndicadores =
          false;

      },


      error: erro => {

        this.carregandoIndicadores =
          false;


        this.disponibilidadesLimitadas =
          [];

        this.integrantesNaoEscalados =
          [];


        const mensagem =
          erro?.error?.message
          ??
          'Não foi possível carregar os indicadores do mês.';


        this.snackbar.error(
          mensagem
        );

      }

    });

  }


  private montarTabela(
    integrantes:
      Integrante[],

    disponibilidades:
      DisponibilidadeIntegrante[]
  ): void {

    this.linhas =
      integrantes

        .map(
          integrante => {

            const preenchimento =
              disponibilidades.find(
                item =>
                  item.integrante_id ===
                  integrante._id
              );


            const disponibilidadesPorData: {
              [dataId: string]:
                boolean | null;
            } = {};


            for (
              const data
              of this.datas
            ) {

              const item =
                preenchimento
                  ?.disponibilidades
                  .find(
                    disponibilidade =>
                      disponibilidade.data_id ===
                      data.id
                  );


              disponibilidadesPorData[
                data.id
              ] =
                item
                  ? item.disponivel
                  : null;

            }


            return {

              integranteId:
                integrante._id,

              nome:
                integrante.nome,

              disponibilidades:
                disponibilidadesPorData

            };

          }
        )

        .sort(
          (a, b) =>
            a.nome.localeCompare(
              b.nome,
              'pt-BR'
            )
        );

  }


  obterDisponibilidade(
    linha:
      LinhaDisponibilidade,

    dataId:
      string
  ): boolean | null {

    return (
      linha.disponibilidades[
        dataId
      ]
      ??
      null
    );

  }


  private obterMesAtual():
    string {

    const hoje =
      new Date();


    const ano =
      hoje.getFullYear();


    const mes =
      String(
        hoje.getMonth() + 1
      )
        .padStart(
          2,
          '0'
        );


    return (
      `${ano}-${mes}`
    );

  }


  formatarMes(
    chaveMes: string
  ): string {

    const [
      ano,
      mes
    ] =
      chaveMes.split(
        '-'
      );


    const meses = [
      'Janeiro',
      'Fevereiro',
      'Março',
      'Abril',
      'Maio',
      'Junho',
      'Julho',
      'Agosto',
      'Setembro',
      'Outubro',
      'Novembro',
      'Dezembro'
    ];


    const indiceMes =
      Number(
        mes
      ) - 1;


    return (
      `${meses[indiceMes]} de ${ano}`
    );

  }


  formatarData(
    data: string
  ): string {

    const [
      ,
      mes,
      dia
    ] =
      data.split(
        '-'
      );


    return (
      `${dia}/${mes}`
    );

  }


  voltar(): void {

    void this.router.navigate([
      '/midia/lideranca/escala'
    ]);

  }

}