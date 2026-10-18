import {
  Component,
  inject,
  OnInit
} from '@angular/core';

import {
  Router
} from '@angular/router';

import {
  AuthService,
  AuthUsuario
} from '../../../../core/services/auth.service';

import {
  DataDisponivel,
  DisponibilidadesService,
  SalvarDisponibilidadeRequest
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


interface DataDisponibilidadeTela {
  data_id: string;

  data: string;

  tipo: string;

  nome_evento: string | null;

  disponivel: boolean;

  escala_criada: boolean;

  salva: boolean;

  editando: boolean;
}


interface DisponibilidadeSalva {
  data_id: string;

  data: string;

  disponivel: boolean;
}


@Component({
  selector: 'app-disponibilidade',

  standalone: true,

  imports: [
    PortalButtonComponent,
    PortalLoadingComponent,
    PortalEmptyStateComponent
  ],

  templateUrl:
    './disponibilidade.component.html',

  styleUrl:
    './disponibilidade.component.scss'
})
export class DisponibilidadeComponent
  implements OnInit {

  private readonly authService =
    inject(AuthService);

  private readonly disponibilidadesService =
    inject(
      DisponibilidadesService
    );

  private readonly snackbar =
    inject(
      PortalSnackbarService
    );

  private readonly router =
    inject(Router);


  readonly usuario:
    AuthUsuario | null =
      this.authService
        .obterUsuario();


  /*
   * Datas exibidas na tela.
   *
   * Somente hoje e datas futuras.
   */
  datas:
    DataDisponibilidadeTela[] = [];


  /*
   * Guarda todas as disponibilidades
   * já existentes do integrante.
   *
   * Inclui datas antigas que não são
   * mais exibidas na tela.
   *
   * Isso é importante para preservar
   * o histórico no momento de salvar.
   */
  private disponibilidadesSalvas:
    DisponibilidadeSalva[] = [];


  carregando = false;

  salvando = false;


  ngOnInit(): void {

    this.carregarDisponibilidades();

  }


  /*
   * =====================================
   * ESTADO DA TELA
   * =====================================
   */

  get temDatasEmEdicao(): boolean {

    return this.datas.some(
      item =>
        !item.escala_criada
        &&
        (
          !item.salva
          ||
          item.editando
        )
    );

  }


  get possuiAlteracao(): boolean {

    return this.datas.some(
      item =>
        item.editando
    );

  }


  /*
   * =====================================
   * CARREGAMENTO
   * =====================================
   */

  private carregarDisponibilidades():
    void {

    if (
      !this.usuario?.id
    ) {

      this.snackbar.error(
        'Não foi possível identificar o integrante.'
      );


      void this.router.navigate([
        '/louvor/integrante'
      ]);


      return;

    }


    this.carregando =
      true;


    this.disponibilidadesService
      .listarDatasDisponiveis(
        'Louvor'
      )
      .subscribe({

        next: response => {

          this.prepararDatas(
            response.data
          );

        },


        error: erro => {

          this.carregando =
            false;


          const mensagem =
            erro?.error?.message
            ??
            (
              'Não foi possível carregar '
              + 'as datas disponíveis.'
            );


          this.snackbar.error(
            mensagem
          );

        }

      });

  }


  /*
   * =====================================
   * PREPARAR DATAS
   * =====================================
   */

  private prepararDatas(
    datasDisponiveis:
      DataDisponivel[]
  ): void {

    if (
      !this.usuario?.id
    ) {

      this.carregando =
        false;

      return;

    }


    this.disponibilidadesService
      .buscarPorIntegrante(
        this.usuario.id,
        'Louvor'
      )
      .subscribe({

        next: response => {

          const salvas =
            response.data
              ?.disponibilidades
            ??
            [];


          /*
           * Guarda também as datas antigas.
           *
           * Elas não aparecem na tela,
           * mas continuam preservadas
           * quando uma nova disponibilidade
           * for salva.
           */
          this.disponibilidadesSalvas =
            salvas.map(
              item => ({

                data_id:
                  item.data_id,

                data:
                  item.data,

                disponivel:
                  item.disponivel

              })
            );


          const hoje =
            this.obterDataHoje();


          this.datas =
            datasDisponiveis

              /*
               * =================================
               * REMOVE DATAS QUE JÁ PASSARAM
               * =================================
               *
               * Hoje ainda aparece.
               *
               * No dia seguinte,
               * deixa de aparecer.
               */
              .filter(
                data =>
                  data.data >= hoje
              )

              /*
               * =================================
               * REGRA DE ESCALA CRIADA
               * =================================
               *
               * Data sem escala:
               * sempre aparece.
               *
               * Data com escala:
               * só continua aparecendo
               * se o integrante já tinha
               * informado disponibilidade.
               */
              .filter(
                data => {

                  const salva =
                    salvas.find(
                      item =>
                        item.data_id
                        ===
                        data._id
                    );


                  return (
                    !data.escala_criada
                    ||
                    !!salva
                  );

                }
              )

              /*
               * Mantém em ordem cronológica.
               */
              .sort(
                (a, b) =>
                  a.data.localeCompare(
                    b.data
                  )
              )

              .map(
                data => {

                  const disponibilidadeSalva =
                    salvas.find(
                      item =>
                        item.data_id
                        ===
                        data._id
                    );


                  const salva =
                    !!disponibilidadeSalva;


                  return {

                    data_id:
                      data._id,

                    data:
                      data.data,

                    tipo:
                      data.tipo,

                    nome_evento:
                      data.nome_evento,

                    disponivel:
                      disponibilidadeSalva
                        ? disponibilidadeSalva
                            .disponivel
                        : true,

                    escala_criada:
                      data.escala_criada,

                    salva,

                    editando:
                      !salva
                      &&
                      !data.escala_criada

                  };

                }
              );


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
              + 'sua disponibilidade.'
            );


          this.snackbar.error(
            mensagem
          );

        }

      });

  }


  /*
   * =====================================
   * DATA ATUAL
   * =====================================
   */

  private obterDataHoje(): string {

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


    const dia =
      String(
        hoje.getDate()
      ).padStart(
        2,
        '0'
      );


    return (
      `${ano}-${mes}-${dia}`
    );

  }


  /*
   * =====================================
   * ALTERAR DISPONIBILIDADE
   * =====================================
   */

  alternarDisponibilidade(
    item:
      DataDisponibilidadeTela
  ): void {

    if (
      item.escala_criada
    ) {
      return;
    }


    if (
      item.salva
      &&
      !item.editando
    ) {
      return;
    }


    item.disponivel =
      !item.disponivel;

  }


  editarDisponibilidade(
    item:
      DataDisponibilidadeTela
  ): void {

    if (
      item.escala_criada
    ) {
      return;
    }


    item.editando =
      true;

  }


  /*
   * =====================================
   * SALVAR
   * =====================================
   */

  salvar(): void {

    if (
      !this.usuario?.id
      ||
      this.salvando
      ||
      !this.temDatasEmEdicao
    ) {
      return;
    }


    this.salvando =
      true;


    /*
     * Começamos pelas disponibilidades
     * que já estavam salvas.
     *
     * Isso inclui as datas antigas
     * ocultas da tela.
     */
    const disponibilidadesMap =
      new Map<
        string,
        DisponibilidadeSalva
      >();


    for (
      const item
      of this.disponibilidadesSalvas
    ) {

      disponibilidadesMap.set(
        item.data_id,
        {
          ...item
        }
      );

    }


    /*
     * Atualiza/adiciona as datas
     * que atualmente aparecem na tela.
     */
    for (
      const item
      of this.datas
    ) {

      disponibilidadesMap.set(
        item.data_id,
        {

          data_id:
            item.data_id,

          data:
            item.data,

          disponivel:
            item.disponivel

        }
      );

    }


    /*
     * Converte novamente para array.
     */
    const disponibilidades =
      Array.from(
        disponibilidadesMap.values()
      )
        .sort(
          (a, b) =>
            a.data.localeCompare(
              b.data
            )
        );


    const dados:
      SalvarDisponibilidadeRequest = {

      integrante_id:
        this.usuario.id,

      integrante_nome:
        this.usuario.nome,

      ministerio:
        'Louvor',

      disponibilidades

    };


    this.disponibilidadesService
      .salvar(
        dados
      )
      .subscribe({

        next: () => {

          this.salvando =
            false;


          /*
           * Atualiza o histórico local
           * com tudo que acabou
           * de ser enviado.
           */
          this.disponibilidadesSalvas =
            disponibilidades.map(
              item => ({
                ...item
              })
            );


          /*
           * As datas visíveis agora
           * estão salvas.
           */
          this.datas =
            this.datas.map(
              item => ({

                ...item,

                salva:
                  true,

                editando:
                  false

              })
            );


          this.snackbar.success(
            'Disponibilidade salva com sucesso.'
          );

        },


        error: erro => {

          this.salvando =
            false;


          const mensagem =
            erro?.error?.message
            ??
            (
              'Não foi possível salvar '
              + 'sua disponibilidade.'
            );


          this.snackbar.error(
            mensagem
          );

        }

      });

  }


  /*
   * =====================================
   * FORMATAÇÃO
   * =====================================
   */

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
      `${dia}/${mes}/${ano}`
    );

  }


  descricaoData(
    item:
      DataDisponibilidadeTela
  ): string {

    if (
      item.tipo === 'Outros'
      &&
      item.nome_evento
    ) {

      return (
        item.nome_evento
      );

    }


    return (
      item.tipo
    );

  }


  /*
   * =====================================
   * VOLTAR
   * =====================================
   */

  voltar(): void {

    void this.router.navigate([
      '/louvor/integrante'
    ]);

  }

}