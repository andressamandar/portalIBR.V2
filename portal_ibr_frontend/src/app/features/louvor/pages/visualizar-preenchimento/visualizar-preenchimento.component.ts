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
  DisponibilidadesService,
  PreenchimentoDisponibilidade
} from '../../../../core/services/disponibilidades.service';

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


interface MesOption
  extends PortalSelectOption {

  id: string;

  nome: string;
}


@Component({
  selector:
    'app-visualizar-preenchimento',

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
    './visualizar-preenchimento.component.html',

  styleUrl:
    './visualizar-preenchimento.component.scss'
})
export class VisualizarPreenchimentoComponent
  implements OnInit {

  private readonly router =
    inject(Router);

  private readonly disponibilidadesService =
    inject(DisponibilidadesService);

  private readonly snackbar =
    inject(PortalSnackbarService);


  integrantes:
    PreenchimentoDisponibilidade[] = [];


  mesesOpcoes:
    MesOption[] = [];


  mesSelecionado:
    MesOption | null = null;


  carregando =
    false;


  ngOnInit(): void {

    this.carregarMeses();

  }


  private carregarMeses(): void {

    this.carregando =
      true;


    this.disponibilidadesService
      .listarDatasDisponiveis(
        'Louvor'
      )
      .subscribe({

        next: response => {

          const mesAtual =
            this.obterMesAtual();


          const meses =
            new Set<string>();


          for (
            const data
            of response.data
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


          const atual =
            this.mesesOpcoes.find(
              opcao =>
                opcao.id ===
                mesAtual
            );


          this.mesSelecionado =
            atual
            ?? this.mesesOpcoes[0]
            ?? null;


          if (
            !this.mesSelecionado
          ) {

            this.integrantes =
              [];

            this.carregando =
              false;

            return;

          }


          this.carregarPreenchimento();

        },


        error: erro => {

          this.carregando =
            false;


          const mensagem =
            erro?.error?.message
            ??
            (
              'Não foi possível carregar '
              + 'as datas.'
            );


          this.snackbar.error(
            mensagem
          );

        }

      });

  }


  selecionarMes(): void {

    this.carregarPreenchimento();

  }


  private carregarPreenchimento(): void {

    if (
      !this.mesSelecionado
    ) {
      return;
    }


    this.carregando =
      true;


    this.disponibilidadesService
      .visualizarPreenchimento(
        'Louvor',
        this.mesSelecionado.id
      )
      .subscribe({

        next: response => {

          this.integrantes =
            response.data;


          this.carregando =
            false;

        },


        error: erro => {

          this.carregando =
            false;


          const mensagem =
            erro?.error?.message
            ??
            (
              'Não foi possível carregar '
              + 'o preenchimento.'
            );


          this.snackbar.error(
            mensagem
          );

        }

      });

  }


  get totalPreencheram(): number {

    return this.integrantes.filter(
      integrante =>
        integrante.status
        === 'preenchido'
    ).length;

  }


  get totalParciais(): number {

    return this.integrantes.filter(
      integrante =>
        integrante.status
        === 'parcial'
    ).length;

  }


  get totalPendentes(): number {

    return this.integrantes.filter(
      integrante =>
        integrante.status
        === 'nao_preencheu'
    ).length;

  }


  async copiarLista(): Promise<void> {

    if (
      this.integrantes.length === 0
    ) {
      return;
    }


    const linhas =
      this.integrantes.map(
        integrante => {

          let status =
            '❌ Não preencheu';


          if (
            integrante.status
            === 'preenchido'
          ) {

            status =
              '✅ Preencheu';

          } else if (
            integrante.status
            === 'parcial'
          ) {

            status =
              '🟡 Parcial';

          }


          return (
            `${status} - ${integrante.nome}`
          );

        }
      );


    const mes =
      this.mesSelecionado?.nome
      ?? '';


    const texto = [

      (
        'PREENCHIMENTO DE '
        + 'DISPONIBILIDADE - LOUVOR'
      ),

      mes,

      '',

      ...linhas

    ].join(
      '\n'
    );


    try {

      await navigator.clipboard
        .writeText(
          texto
        );


      this.snackbar.success(
        'Lista copiada com sucesso.'
      );

    } catch {

      this.snackbar.error(
        'Não foi possível copiar a lista.'
      );

    }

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


    return (
      `${meses[Number(mes) - 1]} de ${ano}`
    );

  }


  voltar(): void {

    void this.router.navigate([
      '/louvor/lideranca/escala'
    ]);

  }

}