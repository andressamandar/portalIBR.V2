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


interface MesOption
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
  templateUrl: './gerenciar-datas.component.html',
  styleUrl: './gerenciar-datas.component.scss'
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


  /*
   * Todas as datas ativas retornadas
   * pelo backend.
   */
  datas:
    DataEscala[] = [];


  /*
   * Datas do mês atualmente
   * selecionado.
   */
  datasFiltradas:
    DataEscala[] = [];


  /*
   * Meses disponíveis no select.
   *
   * Somente meses atuais e futuros
   * que possuem pelo menos uma data.
   */
  mesesOpcoes:
    MesOption[] = [];


  mesSelecionado:
    MesOption | null = null;


  carregando = false;


  ngOnInit(): void {

    this.carregarDatas();

  }


  /*
   * =====================================
   * CARREGAR DATAS
   * =====================================
   */

  carregarDatas(): void {

    this.carregando =
      true;


    this.datasService
      .listar(
        'Louvor'
      )
      .subscribe({

        next: response => {

          this.datas =
            response.data;


          this.prepararMeses();


          this.carregando =
            false;

        },


        error: erro => {

          this.datas =
            [];

          this.datasFiltradas =
            [];

          this.mesesOpcoes =
            [];

          this.mesSelecionado =
            null;

          this.carregando =
            false;


          const mensagem =
            erro?.error?.message ??
            'Não foi possível carregar as datas.';


          this.snackbar.error(
            mensagem
          );

        }

      });

  }


  /*
   * =====================================
   * MESES
   * =====================================
   */

  private prepararMeses(): void {

    const mesAtual =
      this.obterMesAtual();


    /*
     * Descobre todos os meses existentes
     * nas datas ativas.
     */
    const meses =
      new Set<string>();


    for (
      const item
      of this.datas
    ) {

      const mes =
        this.obterChaveMes(
          item.data
        );


      /*
       * Meses anteriores ao mês atual
       * ficam ocultos automaticamente.
       *
       * Exemplo:
       * novembro chegou -> outubro some.
       */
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


    /*
     * Se o mês que já estava selecionado
     * ainda existir, mantemos a seleção.
     */
    if (
      this.mesSelecionado
    ) {

      const mesAindaExiste =
        this.mesesOpcoes.find(
          opcao =>
            opcao.id ===
            this.mesSelecionado?.id
        );


      if (
        mesAindaExiste
      ) {

        this.mesSelecionado =
          mesAindaExiste;


        this.filtrarDatasPorMes();

        return;

      }

    }


    /*
     * Prioridade:
     *
     * 1. mês atual, se possuir datas;
     * 2. primeiro mês futuro disponível.
     */
    const opcaoMesAtual =
      this.mesesOpcoes.find(
        opcao =>
          opcao.id ===
          mesAtual
      );


    this.mesSelecionado =
      opcaoMesAtual
      ?? this.mesesOpcoes[0]
      ?? null;


    this.filtrarDatasPorMes();

  }


  selecionarMes(): void {

    this.filtrarDatasPorMes();

  }


  private filtrarDatasPorMes(): void {

    if (
      !this.mesSelecionado
    ) {

      this.datasFiltradas =
        [];

      return;

    }


    this.datasFiltradas =
      this.datas

        .filter(
          item =>
            this.obterChaveMes(
              item.data
            ) ===
            this.mesSelecionado?.id
        )

        .sort(
          (a, b) =>
            a.data.localeCompare(
              b.data
            )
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
      data.split('-');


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
      chaveMes.split('-');


    const nomesMeses = [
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


    const nomeMes =
      nomesMeses[
        indiceMes
      ];


    if (
      !nomeMes
    ) {

      return chaveMes;

    }


    return (
      `${nomeMes} de ${ano}`
    );

  }


  /*
   * =====================================
   * NAVEGAÇÃO
   * =====================================
   */

  voltar(): void {

    void this.router.navigate([
      '/louvor/lideranca/escala'
    ]);

  }


  novaData(): void {

    void this.router.navigate([
      '/louvor/lideranca/escala/datas/nova'
    ]);

  }


  editarData(
    id: string
  ): void {

    void this.router.navigate([
      '/louvor/lideranca/escala/datas',
      id,
      'editar'
    ]);

  }


  /*
   * =====================================
   * FORMATAÇÃO
   * =====================================
   */

  formatarData(
    data: string
  ): string {

    const partes =
      data.split('-');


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


  /*
   * =====================================
   * REMOVER DATA
   * =====================================
   */

  removerData(
    item: DataEscala
  ): void {

    const nomeData =
      item.tipo === 'Outros'
        ? item.nome_evento ?? 'Evento'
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
                  response.message ??
                  'Data removida com sucesso.'
                );


                /*
                 * Ao recarregar:
                 *
                 * - se ainda houver outras datas
                 *   no mês, permanece no mês;
                 *
                 * - se era a última data daquele
                 *   mês, o mês desaparece do select.
                 */
                this.carregarDatas();

              },


              error: erro => {

                const mensagem =
                  erro?.error?.message ??
                  (
                    'Não foi possível '
                    + 'remover a data.'
                  );


                this.snackbar.error(
                  mensagem
                );

              }

            });

        }
      );

  }

}