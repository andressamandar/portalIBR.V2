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
  MatDialog
} from '@angular/material/dialog';

import {
  DataEscala,
  DatasService
} from '../../../../core/services/datas.service';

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
  PortalDialogComponent
} from '../../../../shared/components/ui/portal-dialog/portal-dialog.component';

import {
  PortalSelectComponent,
  PortalSelectOption
} from '../../../../shared/components/ui/portal-select/portal-select.component';


interface MesDataOption
  extends PortalSelectOption {

  id: string;

  nome: string;
}


@Component({
  selector: 'app-gerenciar-datas',

  standalone: true,

  imports: [
    FormsModule,
    PortalButtonComponent,
    PortalLoadingComponent,
    PortalEmptyStateComponent,
    PortalSelectComponent
  ],

  templateUrl:
    './gerenciar-datas.component.html',

  styleUrl:
    './gerenciar-datas.component.scss'
})
export class GerenciarDatasComponent
  implements OnInit {

  private readonly datasService =
    inject(DatasService);

  private readonly snackbar =
    inject(PortalSnackbarService);

  private readonly router =
    inject(Router);

  private readonly dialog =
    inject(MatDialog);


  datas:
    DataEscala[] = [];


  mesesOpcoes:
    MesDataOption[] = [];


  mesSelecionado:
    MesDataOption | null = null;


  carregando =
    false;


  ngOnInit(): void {

    this.carregarDatas();

  }


  get datasMesSelecionado():
    DataEscala[] {

    if (
      !this.mesSelecionado
    ) {

      return [];

    }


    return this.datas

      .filter(
        item =>
          item.data.startsWith(
            this.mesSelecionado!.id
          )
      )

      .sort(
        (a, b) =>
          a.data.localeCompare(
            b.data
          )
      );

  }


  carregarDatas(): void {

    this.carregando =
      true;


    this.datasService
      .listar(
        'Midia'
      )
      .subscribe({

        next: response => {

          this.datas =
            response.data
              .sort(
                (a, b) =>
                  a.data.localeCompare(
                    b.data
                  )
              );


          this.montarMesesDisponiveis();


          this.carregando =
            false;

        },


        error: erro => {

          this.datas =
            [];

          this.mesesOpcoes =
            [];

          this.mesSelecionado =
            null;

          this.carregando =
            false;


          const mensagem =
            erro?.error?.message
            ??
            'Não foi possível carregar as datas.';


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


    this.datas.forEach(
      item => {

        const mes =
          item.data.substring(
            0,
            7
          );


        /*
         * Exibe somente o mês atual
         * e os meses futuros.
         *
         * As datas antigas continuam
         * normalmente no banco.
         */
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


    /*
     * Se o mês que estava selecionado
     * ainda existir, mantém a seleção.
     */
    const mesSelecionadoAtual =
      this.mesSelecionado?.id;


    if (
      mesSelecionadoAtual
    ) {

      const mesAindaDisponivel =
        this.mesesOpcoes.find(
          item =>
            item.id ===
            mesSelecionadoAtual
        );


      if (
        mesAindaDisponivel
      ) {

        this.mesSelecionado =
          mesAindaDisponivel;

        return;

      }

    }


    /*
     * Prioriza o mês atual.
     * Se não houver datas no mês atual,
     * seleciona o primeiro mês futuro.
     */
    this.mesSelecionado =
      this.mesesOpcoes.find(
        item =>
          item.id ===
          mesAtual
      )
      ??
      this.mesesOpcoes[0];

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


  formatarData(
    data: string
  ): string {

    const partes =
      data.split(
        '-'
      );


    if (
      partes.length !== 3
    ) {

      return data;

    }


    const [
      ano,
      mes,
      dia
    ] =
      partes;


    return (
      `${dia}/${mes}/${ano}`
    );

  }


  novaData(): void {

    void this.router.navigate([
      '/midia/lideranca/escala/datas/nova'
    ]);

  }


  editarData(
    id: string
  ): void {

    void this.router.navigate([
      '/midia/lideranca/escala/datas',
      id,
      'editar'
    ]);

  }


  removerData(
    item: DataEscala
  ): void {

    const nomeData =
      item.tipo ===
        'Outros'
        ? item.nome_evento
          ??
          'Evento'
        : item.tipo;


    const dialogRef =
      this.dialog.open(
        PortalDialogComponent,
        {
          data: {

            title:
              'Remover data',

            message:
              (
                `Deseja realmente remover `
                + `${nomeData} de `
                + `${this.formatarData(item.data)}?`
              ),

            type:
              'danger',

            confirmText:
              'Remover',

            cancelText:
              'Cancelar'

          }
        }
      );


    dialogRef
      .afterClosed()
      .subscribe(
        confirmado => {

          if (
            confirmado !== true
          ) {

            return;

          }


          this.datasService
            .desativar(
              item._id
            )
            .subscribe({

              next: response => {

                this.snackbar.success(
                  response.message
                  ??
                  'Data removida com sucesso.'
                );


                this.carregarDatas();

              },


              error: erro => {

                const mensagem =
                  erro?.error?.message
                  ??
                  'Não foi possível remover a data.';


                this.snackbar.error(
                  mensagem
                );

              }

            });

        }
      );

  }

}