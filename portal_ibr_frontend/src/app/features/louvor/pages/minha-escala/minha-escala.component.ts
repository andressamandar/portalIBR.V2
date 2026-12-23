import {
  Component,
  inject,
  OnInit
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { jsPDF } from 'jspdf';

import {
  AuthService
} from '../../../../core/services/auth.service';

import {
  Escala,
  EscalasService
} from '../../../../core/services/escalas.service';

import {
  LouvorEscalado,
  LouvoresEscalaService
} from '../../../../core/services/louvores-escala.service';

import {
  PortalSnackbarService
} from '../../../../core/services/portal-snackbar.service';

import {
  PortalButtonComponent
} from '../../../../shared/components/ui/portal-button/portal-button.component';

import {
  PortalLoadingComponent
} from '../../../../shared/components/ui/portal-loading/portal-loading.component';


interface MinhaEscalaItem {

  escala: Escala;

  funcoes: string[];

  louvores: LouvorEscalado[];

}


interface MesEscalaOption {

  id: string;

  nome: string;

}


@Component({
  selector: 'app-minha-escala',

  standalone: true,

  imports: [
    FormsModule,
    PortalButtonComponent,
    PortalLoadingComponent
  ],

  templateUrl: './minha-escala.component.html',

  styleUrl: './minha-escala.component.scss'
})
export class MinhaEscalaComponent
  implements OnInit {

  private readonly router =
    inject(Router);

  private readonly authService =
    inject(AuthService);

  private readonly escalasService =
    inject(EscalasService);

  private readonly louvoresEscalaService =
    inject(LouvoresEscalaService);

  private readonly snackbar =
    inject(PortalSnackbarService);


  carregando = false;

  gerandoPdf = false;

  escalas: MinhaEscalaItem[] = [];

  mesesOpcoes: MesEscalaOption[] = [];

  mesSelecionado =
    this.obterDataHoje().slice(0, 7);


  ngOnInit(): void {

    this.carregarMinhaEscala();

  }


  get escalasFiltradas(): MinhaEscalaItem[] {

    return this.escalas

      .filter(
        item =>
          item.escala.data.slice(0, 7) ===
          this.mesSelecionado
      )

      .sort(
        (a, b) =>
          a.escala.data.localeCompare(
            b.escala.data
          )
      );

  }


  get nomeMesSelecionado(): string {

    return this.formatarMes(
      this.mesSelecionado
    );

  }


  private formatarMes(
    mes: string
  ): string {

    const [ano, numeroMes] =
      mes.split('-').map(Number);

    const data =
      new Date(ano, numeroMes - 1, 1);

    const nome =
      data.toLocaleDateString(
        'pt-BR',
        {
          month: 'long',
          year: 'numeric'
        }
      );

    return nome.charAt(0).toUpperCase()
      + nome.slice(1);

  }


  private prepararMeses(): void {

    const mesAtual =
      this.obterDataHoje().slice(0, 7);

    const meses = new Set<string>();

    meses.add(mesAtual);

    this.escalas.forEach(
      item => {

        meses.add(
          item.escala.data.slice(0, 7)
        );

      }
    );

    this.mesesOpcoes =
      Array.from(meses)

        .sort(
          (a, b) =>
            a.localeCompare(b)
        )

        .map(
          mes => ({
            id: mes,
            nome: this.formatarMes(mes)
          })
        );

    if (
      !meses.has(this.mesSelecionado)
    ) {

      this.mesSelecionado = mesAtual;

    }

  }


  selecionarMes(
    mes: string
  ): void {

    this.mesSelecionado = mes;

  }


  private carregarMinhaEscala(): void {

    const usuario =
      this.authService.obterUsuario();

    if (!usuario?.id) {

      this.snackbar.error(
        'Não foi possível identificar o integrante.'
      );

      return;

    }


    this.carregando = true;


    this.escalasService
      .listar('Louvor')
      .subscribe({

        next: response => {

          const hoje =
            this.obterDataHoje();


          const minhasEscalas =
            response.data

              .filter(
                escala =>
                  escala.data >= hoje
              )

              .map(
                escala => ({
                  escala,

                  funcoes:
                    this.obterFuncoesIntegrante(
                      escala,
                      usuario.id!
                    )
                })
              )

              .filter(
                item =>
                  item.funcoes.length > 0
              )

              .sort(
                (a, b) =>
                  a.escala.data.localeCompare(
                    b.escala.data
                  )
              );


          if (
            minhasEscalas.length === 0
          ) {

            this.escalas = [];

            this.prepararMeses();

            this.carregando = false;

            return;

          }


          const requisicoes =
            minhasEscalas.map(

              item =>
                this.louvoresEscalaService
                  .buscarPorData(
                    item.escala.data_id,
                    'Louvor'
                  )

            );


          forkJoin(requisicoes)
            .subscribe({

              next:
                respostasLouvores => {

                  this.escalas =
                    minhasEscalas.map(

                      (item, indice) => {

                        const resposta =
                          respostasLouvores[indice];

                        return {

                          escala:
                            item.escala,

                          funcoes:
                            item.funcoes,

                          louvores:
                            resposta.data
                              ?.louvores
                            ?? []

                        };

                      }

                    );


                  this.prepararMeses();

                  this.carregando = false;

                },


              error: erro => {

                this.carregando = false;

                const mensagem =
                  erro?.error?.message ??
                  'Não foi possível carregar os louvores das escalas.';

                this.snackbar.error(
                  mensagem
                );

              }

            });

        },


        error: erro => {

          this.carregando = false;

          const mensagem =
            erro?.error?.message ??
            'Não foi possível carregar sua escala.';

          this.snackbar.error(
            mensagem
          );

        }

      });

  }


  private obterFuncoesIntegrante(
    escala: Escala,
    integranteId: string
  ): string[] {

    return Object.entries(
      escala.funcoes
    )

      .filter(

        ([, integrantes]) =>

          integrantes.some(
            integrante =>
              integrante.id ===
              integranteId
          )

      )

      .map(
        ([nomeFuncao]) =>
          nomeFuncao
      );

  }


  private obterDataHoje(): string {

    const hoje =
      new Date();

    const ano =
      hoje.getFullYear();

    const mes =
      String(
        hoje.getMonth() + 1
      ).padStart(2, '0');

    const dia =
      String(
        hoje.getDate()
      ).padStart(2, '0');

    return `${ano}-${mes}-${dia}`;

  }


  formatarData(
    data: string
  ): string {

    const [
      ano,
      mes,
      dia
    ] = data.split('-');

    return `${dia}/${mes}/${ano}`;

  }


  obterDescricaoData(
    escala: Escala
  ): string {

    return this.formatarData(
      escala.data
    );

  }


  baixarPdf(): void {

    const escalasMes =
      this.escalasFiltradas;

    if (
      escalasMes.length === 0 ||
      this.gerandoPdf
    ) {

      return;

    }


    this.gerandoPdf = true;


    try {

      const usuario =
        this.authService
          .obterUsuario();

      const doc =
        new jsPDF();

      let y = 20;


      doc.setFont(
        'helvetica',
        'bold'
      );

      doc.setFontSize(18);

      doc.text(
        'Minha Escala - Ministério de Louvor',
        14,
        y
      );


      y += 10;


      doc.setFont(
        'helvetica',
        'normal'
      );

      doc.setFontSize(11);

      doc.text(
        `Integrante: ${usuario?.nome ?? ''}`,
        14,
        y
      );


      y += 7;


      doc.text(
        `Mês: ${this.nomeMesSelecionado}`,
        14,
        y
      );


      y += 12;


      escalasMes.forEach(

        (item, indice) => {

          if (y > 250) {

            doc.addPage();

            y = 20;

          }


          doc.setFont(
            'helvetica',
            'bold'
          );

          doc.setFontSize(14);

          doc.text(
            this.formatarData(
              item.escala.data
            ),
            14,
            y
          );


          y += 7;


          doc.setFont(
            'helvetica',
            'normal'
          );

          doc.setFontSize(11);

          doc.text(
            `Função(ões): ${item.funcoes.join(', ')}`,
            14,
            y
          );


          y += 8;


          doc.setFont(
            'helvetica',
            'bold'
          );

          doc.text(
            'Louvores:',
            14,
            y
          );


          y += 7;


          doc.setFont(
            'helvetica',
            'normal'
          );


          if (
            item.louvores.length === 0
          ) {

            const mensagem =
              'Nenhum louvor escalado para esta data até o momento.';

            const linhas =
              doc.splitTextToSize(
                mensagem,
                175
              );

            doc.text(
              linhas,
              18,
              y
            );

            y += linhas.length * 6;

          } else {

            item.louvores.forEach(

              (louvor, louvorIndice) => {

                if (y > 270) {

                  doc.addPage();

                  y = 20;

                }


                const tom =
                  louvor.tom

                    ? ` - Tom: ${louvor.tom}`

                    : '';


                const texto =
                  `${louvorIndice + 1}. ${louvor.louvor}${tom}`;


                const linhas =
                  doc.splitTextToSize(
                    texto,
                    170
                  );


                doc.text(
                  linhas,
                  18,
                  y
                );


                y += linhas.length * 6;

              }

            );

          }


          if (
            indice < escalasMes.length - 1
          ) {

            y += 6;

            doc.setDrawColor(220);

            doc.line(
              14,
              y,
              196,
              y
            );

            y += 10;

          }

        }

      );


      doc.save(
        `minha-escala-louvor-${this.mesSelecionado}.pdf`
      );


      this.snackbar.success(
        'PDF da sua escala gerado com sucesso.'
      );

    } catch (erro) {

      console.error(
        'Erro ao gerar PDF:',
        erro
      );

      this.snackbar.error(
        'Não foi possível gerar o PDF da sua escala.'
      );

    } finally {

      this.gerandoPdf = false;

    }

  }


  voltar(): void {

    void this.router.navigate([
      '/louvor/integrante'
    ]);

  }

}