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
  DataDisponivel,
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


interface MesOption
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
    inject(DisponibilidadesService);

  private readonly integrantesService =
    inject(IntegrantesService);

  private readonly snackbar =
    inject(PortalSnackbarService);


  carregando = false;


  mesesOpcoes:
    MesOption[] = [];


  mesSelecionado:
    MesOption | null = null;


  datas:
    ColunaData[] = [];


  linhas:
    LinhaDisponibilidade[] = [];


  disponibilidadesLimitadas:
    DisponibilidadeLimitada[] = [];


  integrantesNaoEscalados:
    IntegranteNaoEscalado[] = [];


  private todasDatas:
    DataDisponivel[] = [];


  private integrantes:
    Integrante[] = [];


  private disponibilidades:
    DisponibilidadeIntegrante[] = [];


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
            'Louvor'
          ),

      integrantes:
        this.integrantesService
          .listar(
            'Louvor'
          ),

      disponibilidades:
        this.disponibilidadesService
          .listar(
            'Louvor'
          )

    }).subscribe({

      next: response => {

        this.todasDatas =
          response.datas.data;


        this.integrantes =
          response.integrantes.data;


        this.disponibilidades =
          response.disponibilidades.data;


        this.prepararMeses();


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
          (
            'Não foi possível carregar '
            + 'as disponibilidades.'
          );


        this.snackbar.error(
          mensagem
        );

      }

    });

  }


  private prepararMeses(): void {

    const mesAtual =
      this.obterMesAtual();


    const meses =
      new Set<string>();


    for (
      const data
      of this.todasDatas
    ) {

      const mes =
        this.obterChaveMes(
          data.data
        );


      if (
        mes < mesAtual
      ) {
        continue;
      }


      meses.add(
        mes
      );

    }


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


    const opcaoAtual =
      this.mesesOpcoes.find(
        opcao =>
          opcao.id ===
          mesAtual
      );


    this.mesSelecionado =
      opcaoAtual
      ?? this.mesesOpcoes[0]
      ?? null;


    this.aplicarMesSelecionado();

  }


  selecionarMes(): void {

    this.aplicarMesSelecionado();

    this.carregarIndicadoresMes();

  }


  private aplicarMesSelecionado(): void {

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
            this.obterChaveMes(
              data.data
            )
            ===
            this.mesSelecionado?.id
        )

        .sort(
          (a, b) =>
            a.data.localeCompare(
              b.data
            )
        )

        .map(
          data => ({

            id:
              data._id,

            data:
              data.data,

            descricao:
              data.tipo === 'Outros'
                ? data.nome_evento
                  ?? 'Evento'
                : data.tipo

          })
        );


    this.montarTabela();

  }


  private carregarIndicadoresMes(): void {

    if (
      !this.mesSelecionado
    ) {

      this.disponibilidadesLimitadas =
        [];

      this.integrantesNaoEscalados =
        [];

      return;

    }


    const mes =
      this.mesSelecionado.id;


    this.disponibilidadesLimitadas =
      [];

    this.integrantesNaoEscalados =
      [];


    forkJoin({

      limitadas:
        this.disponibilidadesService
          .listarLimitadas(
            'Louvor',
            mes
          ),

      naoEscalados:
        this.disponibilidadesService
          .listarNaoEscaladosMes(
            'Louvor',
            mes
          )

    }).subscribe({

      next: response => {

        if (
          this.mesSelecionado?.id
          !== mes
        ) {
          return;
        }


        this.disponibilidadesLimitadas =
          response.limitadas.data;


        this.integrantesNaoEscalados =
          response.naoEscalados.data;

      },


      error: erro => {

        const mensagem =
          erro?.error?.message
          ??
          (
            'Não foi possível carregar '
            + 'os indicadores do mês.'
          );


        this.snackbar.error(
          mensagem
        );

      }

    });

  }


  private montarTabela(): void {

    this.linhas =
      this.integrantes

        .map(
          integrante => {

            const preenchimento =
              this.disponibilidades
                .find(
                  item =>
                    item.integrante_id
                    ===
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
                      disponibilidade.data_id
                      ===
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
    linha: LinhaDisponibilidade,
    dataId: string
  ): boolean | null {

    return (
      linha.disponibilidades[
        dataId
      ]
      ?? null
    );

  }


  formatarData(
    data: string
  ): string {

    const [
      ano,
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


  private obterMesAtual(): string {

    const hoje =
      new Date();


    const ano =
      hoje.getFullYear();


    const mes =
      String(
        hoje.getMonth() + 1
      ).padStart(
        2,
        '0'
      );


    return (
      `${ano}-${mes}`
    );

  }


  private obterChaveMes(
    data: string
  ): string {

    const [
      ano,
      mes
    ] =
      data.split(
        '-'
      );


    return (
      `${ano}-${mes}`
    );

  }


  private formatarMes(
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


    const nomeMes =
      meses[
        Number(
          mes
        ) - 1
      ];


    return (
      `${nomeMes} de ${ano}`
    );

  }


  voltar(): void {

    void this.router.navigate([
      '/louvor/lideranca/escala'
    ]);

  }

}