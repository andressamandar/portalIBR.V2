import {Component,inject,OnInit} from '@angular/core';
import {Router} from '@angular/router';
import { forkJoin} from 'rxjs';
import { AuthService, AuthUsuario} from '../../../../core/services/auth.service';
import {DataDisponivel, DisponibilidadeItem, DisponibilidadesService, SalvarDisponibilidadeRequest} from '../../../../core/services/disponibilidades.service';
import {Escala, EscalasService} from '../../../../core/services/escalas.service';
import {PortalSnackbarService} from '../../../../core/services/portal-snackbar.service';
import { PortalButtonComponent} from '../../../../shared/components/ui/portal-button/portal-button.component';
import {PortalLoadingComponent} from '../../../../shared/components/ui/portal-loading/portal-loading.component';
import { PortalEmptyStateComponent} from '../../../../shared/components/ui/portal-empty-state/portal-empty-state.component';


interface DataDisponibilidadeTela {

  data_id: string;

  data: string;

  tipo: string;

  nome_evento: string | null;

  disponivel: boolean;

  bloqueadaPorLouvor: boolean;

  escala_criada: boolean;

  salva: boolean;

  editando: boolean;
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

  private readonly escalasService =
    inject(EscalasService);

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


  datas:
    DataDisponibilidadeTela[] = [];


  private disponibilidadesSalvas:
    DisponibilidadeItem[] = [];


  carregando =
    false;


  salvando =
    false;


  ngOnInit(): void {

    this.carregarDisponibilidades();

  }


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


  private carregarDisponibilidades():
    void {

    if (
      !this.usuario?.id
    ) {

      this.snackbar.error(
        'Não foi possível identificar o integrante.'
      );


      void this.router.navigate([
        '/midia/integrante'
      ]);


      return;

    }


    this.carregando =
      true;


    forkJoin({

      datas:
        this.disponibilidadesService
          .listarDatasDisponiveis(
            'Midia'
          ),

      disponibilidade:
        this.disponibilidadesService
          .buscarPorIntegrante(
            this.usuario.id,
            'Midia'
          ),

      escalasLouvor:
        this.escalasService
          .listar(
            'Louvor'
          )

    }).subscribe({

      next: response => {

        const datasDisponiveis =
          response.datas.data;


        const disponibilidadesSalvas =
          response.disponibilidade
            .data
            ?.disponibilidades
          ??
          [];


        const escalasLouvor =
          response.escalasLouvor.data;


        /*
         * Mantemos uma cópia completa
         * das disponibilidades já salvas.
         *
         * Isso é importante porque datas
         * antigas deixam de aparecer na tela,
         * mas não podem ser apagadas do banco
         * quando o usuário salvar novamente.
         */
        this.disponibilidadesSalvas =
          disponibilidadesSalvas.map(
            item => ({
              ...item
            })
          );


        this.prepararDatas(
          datasDisponiveis,
          disponibilidadesSalvas,
          escalasLouvor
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
          'Não foi possível carregar as datas disponíveis.';


        this.snackbar.error(
          mensagem
        );

      }

    });

  }


  private prepararDatas(
    datasDisponiveis:
      DataDisponivel[],

    disponibilidadesSalvas:
      DisponibilidadeItem[],

    escalasLouvor:
      Escala[]
  ): void {

    if (
      !this.usuario?.id
    ) {

      return;

    }


    const hoje =
      this.obterDataHoje();


    this.datas =
      datasDisponiveis

        /*
         * Datas anteriores a hoje
         * não aparecem mais para o
         * integrante.
         *
         * A data de hoje permanece.
         */
        .filter(
          data =>
            data.data >= hoje
        )

        /*
         * Se a escala da Mídia já foi
         * criada, a data só continua
         * aparecendo caso o integrante
         * já tenha preenchido aquela data.
         */
        .filter(
          data => {

            const disponibilidadeSalva =
              disponibilidadesSalvas.find(
                item =>
                  item.data_id ===
                  data._id
              );


            return (
              !data.escala_criada
              ||
              !!disponibilidadeSalva
            );

          }
        )

        .sort(
          (a, b) =>
            a.data.localeCompare(
              b.data
            )
        )

        .map(
          data => {

            const disponibilidadeSalva =
              disponibilidadesSalvas.find(
                item =>
                  item.data_id ===
                  data._id
              );


            const bloqueadaPorLouvor =
              this.estaEscaladoNoLouvor(
                data.data,
                escalasLouvor
              );


            const salva =
              !!disponibilidadeSalva;


            /*
             * Se a escala da Mídia já foi
             * criada, preservamos exatamente
             * o valor que já estava salvo.
             *
             * Isso evita tentar alterar uma
             * disponibilidade bloqueada ao
             * salvar outra data.
             */
            let disponivel =
              disponibilidadeSalva
                ? disponibilidadeSalva
                    .disponivel
                : true;


            /*
             * Enquanto a escala da Mídia
             * ainda não foi criada, uma
             * escala no Louvor bloqueia
             * automaticamente a pessoa
             * como indisponível na Mídia.
             */
            if (
              bloqueadaPorLouvor
              &&
              !data.escala_criada
            ) {

              disponivel =
                false;

            }


            return {

              data_id:
                data._id,

              data:
                data.data,

              tipo:
                data.tipo,

              nome_evento:
                data.nome_evento,

              bloqueadaPorLouvor,

              escala_criada:
                data.escala_criada,

              salva,

              editando:
                !salva
                &&
                !data.escala_criada,

              disponivel

            };

          }
        );

  }


  private estaEscaladoNoLouvor(
    data: string,
    escalasLouvor: Escala[]
  ): boolean {

    if (
      !this.usuario?.id
    ) {

      return false;

    }


    const escalaDaData =
      escalasLouvor.find(
        escala =>
          escala.data ===
          data
      );


    if (
      !escalaDaData
    ) {

      return false;

    }


    return Object
      .values(
        escalaDaData.funcoes
        ??
        {}
      )
      .some(
        integrantes =>
          integrantes.some(
            integrante =>
              integrante.id ===
              this.usuario?.id
          )
      );

  }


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
      item.bloqueadaPorLouvor
    ) {

      this.snackbar.warning(
        'Você já está escalado no Ministério de Louvor nesta data.'
      );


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


    if (
      item.bloqueadaPorLouvor
    ) {

      this.snackbar.warning(
        'Você já está escalado no Ministério de Louvor nesta data.'
      );


      return;

    }


    item.editando =
      true;

  }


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
     * Começamos com tudo que já estava
     * salvo no banco.
     *
     * Assim preservamos datas antigas
     * que não aparecem mais na tela.
     */
    const disponibilidadesMap =
      new Map<
        string,
        DisponibilidadeItem
      >();


    this.disponibilidadesSalvas.forEach(
      item => {

        disponibilidadesMap.set(
          item.data_id,
          {
            ...item
          }
        );

      }
    );


    /*
     * Depois atualizamos somente as
     * datas atualmente visíveis.
     */
    this.datas.forEach(
      item => {

        const disponibilidadeAnterior =
          disponibilidadesMap.get(
            item.data_id
          );


        let disponivel =
          item.disponivel;


        /*
         * Data com escala da Mídia criada
         * não pode ser modificada pelo
         * integrante.
         */
        if (
          item.escala_criada
          &&
          disponibilidadeAnterior
        ) {

          disponivel =
            disponibilidadeAnterior
              .disponivel;

        } else if (
          item.bloqueadaPorLouvor
        ) {

          disponivel =
            false;

        }


        disponibilidadesMap.set(
          item.data_id,
          {

            data_id:
              item.data_id,

            data:
              item.data,

            disponivel

          }
        );

      }
    );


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
        'Midia',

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
           * Atualizamos a cópia local
           * completa depois do salvamento.
           */
          this.disponibilidadesSalvas =
            dados.disponibilidades.map(
              item => ({
                ...item
              })
            );


          this.datas =
            this.datas.map(
              item => {

                const salva =
                  dados.disponibilidades.find(
                    disponibilidade =>
                      disponibilidade.data_id ===
                      item.data_id
                  );


                return {

                  ...item,

                  disponivel:
                    salva?.disponivel
                    ??
                    item.disponivel,

                  salva:
                    true,

                  editando:
                    false

                };

              }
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
            'Não foi possível salvar sua disponibilidade.';


          this.snackbar.error(
            mensagem
          );

        }

      });

  }


  private obterDataHoje():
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


    const dia =
      String(
        hoje.getDate()
      )
        .padStart(
          2,
          '0'
        );


    return (
      `${ano}-${mes}-${dia}`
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
      `${dia}/${mes}/${ano}`
    );

  }


  descricaoData(
    item:
      DataDisponibilidadeTela
  ): string {

    if (
      item.tipo ===
        'Outros'
      &&
      item.nome_evento
    ) {

      return item.nome_evento;

    }


    return item.tipo;

  }


  voltar(): void {

    void this.router.navigate([
      '/midia/integrante'
    ]);

  }

}