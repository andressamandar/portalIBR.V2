import {Component,inject, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {Router} from '@angular/router';
import {DisponibilidadesService,
  PreenchimentoDisponibilidade,
  StatusPreenchimento
} from '../../../../core/services/disponibilidades.service';
import {PortalSnackbarService} from '../../../../core/services/portal-snackbar.service';
import {PortalButtonComponent} from '../../../../shared/components/ui/portal-button/portal-button.component';
import {PortalLoadingComponent} from '../../../../shared/components/ui/portal-loading/portal-loading.component';
import { PortalEmptyStateComponent} from '../../../../shared/components/ui/portal-empty-state/portal-empty-state.component';
import {
  PortalSelectComponent,
  PortalSelectOption
} from '../../../../shared/components/ui/portal-select/portal-select.component';


interface MesPreenchimentoOption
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
    inject(
      DisponibilidadesService
    );

  private readonly snackbar =
    inject(
      PortalSnackbarService
    );


  integrantes:
    PreenchimentoDisponibilidade[] = [];


  mesesOpcoes:
    MesPreenchimentoOption[] = [];


  mesSelecionado:
    MesPreenchimentoOption | null = null;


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
        'Midia'
      )
      .subscribe({

        next: response => {

          const mesAtual =
            this.obterMesAtual();


          const meses =
            new Set<string>();


          response.data.forEach(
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

            this.integrantes =
              [];

            this.carregando =
              false;

            return;

          }


          this.mesSelecionado =
            this.mesesOpcoes.find(
              item =>
                item.id ===
                mesAtual
            )
            ??
            this.mesesOpcoes[0];


          this.carregarPreenchimento();

        },


        error: erro => {

          this.carregando =
            false;


          this.mesesOpcoes =
            [];

          this.mesSelecionado =
            null;

          this.integrantes =
            [];


          const mensagem =
            erro?.error?.message
            ??
            'Não foi possível carregar os meses disponíveis.';


          this.snackbar.error(
            mensagem
          );

        }

      });

  }


  selecionarMes(): void {

    if (
      !this.mesSelecionado
    ) {

      this.integrantes =
        [];

      return;

    }


    this.carregarPreenchimento();

  }


  private carregarPreenchimento():
    void {

    if (
      !this.mesSelecionado
    ) {

      this.integrantes =
        [];

      this.carregando =
        false;

      return;

    }


    this.carregando =
      true;


    this.disponibilidadesService
      .visualizarPreenchimento(
        'Midia',
        this.mesSelecionado.id
      )
      .subscribe({

        next: response => {

          this.integrantes =
            response.data
              .sort(
                (a, b) =>
                  a.nome.localeCompare(
                    b.nome,
                    'pt-BR'
                  )
              );


          this.carregando =
            false;

        },


        error: erro => {

          this.carregando =
            false;


          this.integrantes =
            [];


          const mensagem =
            erro?.error?.message
            ??
            'Não foi possível carregar o preenchimento.';


          this.snackbar.error(
            mensagem
          );

        }

      });

  }


  get totalPreencheram(): number {

    return this.integrantes.filter(
      integrante =>
        integrante.status ===
        'preenchido'
    ).length;

  }


  get totalParciais(): number {

    return this.integrantes.filter(
      integrante =>
        integrante.status ===
        'parcial'
    ).length;

  }


  get totalNaoPreencheram(): number {

    return this.integrantes.filter(
      integrante =>
        integrante.status ===
        'nao_preencheu'
    ).length;

  }


  obterIconeStatus(
    status: StatusPreenchimento
  ): string {

    switch (
      status
    ) {

      case 'preenchido':

        return 'check_circle';


      case 'parcial':

        return 'pending';


      default:

        return 'cancel';

    }

  }


  obterTextoStatus(
    status: StatusPreenchimento
  ): string {

    switch (
      status
    ) {

      case 'preenchido':

        return 'Preencheu';


      case 'parcial':

        return 'Parcial';


      default:

        return 'Não preencheu';

    }

  }


  obterClasseStatus(
    status: StatusPreenchimento
  ): string {

    switch (
      status
    ) {

      case 'preenchido':

        return 'preenchido';


      case 'parcial':

        return 'parcial';


      default:

        return 'nao-preencheu';

    }

  }


  async copiarLista():
    Promise<void> {

    if (
      this.integrantes.length === 0
    ) {

      return;

    }


    const linhas =
      this.integrantes.map(
        integrante => {

          let status =
            '❌';


          if (
            integrante.status ===
            'preenchido'
          ) {

            status =
              '✅';

          } else if (
            integrante.status ===
            'parcial'
          ) {

            status =
              '🟡';

          }


          return (
            `${status} `
            + `${integrante.nome} `
            + `(${integrante.datas_preenchidas}/${integrante.total_datas})`
          );

        }
      );


    const mes =
      this.mesSelecionado
        ? this.formatarMes(
            this.mesSelecionado.id
          )
        : '';


    const texto = [

      'PREENCHIMENTO DE DISPONIBILIDADE - MÍDIA',

      mes.toUpperCase(),

      '',

      ...linhas

    ].join(
      '\n'
    );


    try {

      await navigator
        .clipboard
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


  voltar(): void {

    void this.router.navigate([
      '/midia/lideranca/escala'
    ]);

  }

}