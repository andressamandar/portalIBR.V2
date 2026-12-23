import {
  Component,
  inject,
  OnInit
} from '@angular/core';

import { FormsModule } from '@angular/forms';

import { Router } from '@angular/router';

import { forkJoin } from 'rxjs';

import jsPDF from 'jspdf';

import autoTable from 'jspdf-autotable';

import {
  DataEscala,
  DatasService
} from '../../../../core/services/datas.service';

import {
  Escala,
  EscalasService
} from '../../../../core/services/escalas.service';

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


interface MesEscalaOption {
  id: string;
  nome: string;
}


@Component({
  selector: 'app-download-escala',
  standalone: true,
  imports: [
    FormsModule,
    PortalButtonComponent,
    PortalLoadingComponent,
    PortalEmptyStateComponent
  ],
  templateUrl: './download-escala.component.html',
  styleUrl: './download-escala.component.scss'
})
export class DownloadEscalaComponent
  implements OnInit {

  private readonly router =
    inject(Router);

  private readonly escalasService =
    inject(EscalasService);

  private readonly datasService =
    inject(DatasService);

  private readonly snackbar =
    inject(PortalSnackbarService);


  escalas: Escala[] = [];

  datas: DataEscala[] = [];

  mesesOpcoes: MesEscalaOption[] = [];

  mesSelecionado = '';

  carregando = false;

  gerandoPdf = false;


  ngOnInit(): void {

    this.carregarDados();

  }


  get escalasFiltradas(): Escala[] {

    return this.escalas
      .filter(
        escala =>
          escala.data.substring(0, 7) ===
          this.mesSelecionado
      )
      .sort(
        (a, b) =>
          a.data.localeCompare(b.data)
      );

  }


  get nomeMesSelecionado(): string {

    return this.formatarMes(
      this.mesSelecionado
    );

  }


  private carregarDados(): void {

    this.carregando = true;

    forkJoin({

      escalas:
        this.escalasService.listar(
          'Midia'
        ),

      datas:
        this.datasService.listar(
          'Midia'
        )

    }).subscribe({

      next: response => {

        this.escalas =
          response.escalas.data;

        this.datas =
          response.datas.data;

        this.prepararMeses();

        this.carregando = false;

      },

      error: erro => {

        this.carregando = false;

        const mensagem =
          erro?.error?.message ??
          'Não foi possível carregar as escalas.';

        this.snackbar.error(
          mensagem
        );

      }

    });

  }


  private prepararMeses(): void {

    const meses = [
      ...new Set(
        this.escalas.map(
          escala =>
            escala.data.substring(0, 7)
        )
      )
    ].sort();


    this.mesesOpcoes =
      meses.map(mes => ({

        id: mes,

        nome:
          this.formatarMes(mes)

      }));


    const mesAtual =
      this.obterMesAtual();


    if (meses.includes(mesAtual)) {

      this.mesSelecionado =
        mesAtual;

    } else {

      this.mesSelecionado =
        meses.find(
          mes => mes >= mesAtual
        )
        ??
        meses[meses.length - 1]
        ??
        '';

    }

  }


  private obterMesAtual(): string {

    const hoje = new Date();

    const ano =
      hoje.getFullYear();

    const mes =
      String(
        hoje.getMonth() + 1
      ).padStart(2, '0');

    return `${ano}-${mes}`;

  }


  private formatarMes(
    mes: string
  ): string {

    if (!mes) {

      return '';

    }

    const [ano, numeroMes] =
      mes.split('-');

    const data = new Date(
      Number(ano),
      Number(numeroMes) - 1,
      1
    );

    const nome =
      data.toLocaleDateString(
        'pt-BR',
        {
          month: 'long',
          year: 'numeric'
        }
      );

    return (
      nome.charAt(0).toUpperCase()
      +
      nome.slice(1)
    );

  }


  selecionarMes(
    mes: string
  ): void {

    this.mesSelecionado = mes;

  }


  obterFuncoesPreenchidas(
    escala: Escala
  ): string[] {

    return Object.keys(
      escala.funcoes ?? {}
    ).filter(
      funcao =>
        (
          escala.funcoes[funcao] ?? []
        ).length > 0
    );

  }


  private obterDescricaoData(
    escala: Escala
  ): string {

    const dataCadastrada =
      this.datas.find(
        data =>
          data._id ===
          escala.data_id
      );

    if (!dataCadastrada) {

      return '';

    }

    if (
      dataCadastrada.tipo === 'Outros'
    ) {

      return (
        dataCadastrada.nome_evento ??
        'Evento'
      );

    }

    return dataCadastrada.tipo;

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

      const pdf = new jsPDF({

        orientation: 'portrait',

        unit: 'mm',

        format: 'a4'

      });


      pdf.setFont(
        'helvetica',
        'bold'
      );

      pdf.setFontSize(16);

      pdf.text(
        'MINISTÉRIO DE MÍDIA',
        14,
        16
      );


      pdf.setFontSize(12);

      pdf.text(
        `ESCALA - ${this.nomeMesSelecionado.toUpperCase()}`,
        14,
        23
      );


      const corpo: any[] = [];


      for (
        const escala of escalasMes
      ) {

        const descricao =
          this.obterDescricaoData(
            escala
          );


        const tituloData =
          descricao

            ? `${this.formatarData(escala.data)} - ${descricao}`

            : this.formatarData(
                escala.data
              );


        corpo.push([

          {
            content: tituloData,

            colSpan: 2,

            styles: {
              fontStyle: 'bold'
            }
          }

        ]);


        const funcoes =
          this.obterFuncoesPreenchidas(
            escala
          );


        for (
          const funcao of funcoes
        ) {

          const integrantes =
            escala.funcoes[funcao]
              .map(
                integrante =>
                  integrante.nome
              )
              .join(', ');


          corpo.push([

            funcao,

            integrantes

          ]);

        }

      }


      autoTable(

        pdf,

        {

          startY: 30,

          head: [
            [
              'Função',
              'Integrantes'
            ]
          ],

          body: corpo,

          theme: 'grid',

          styles: {

            font: 'helvetica',

            fontSize: 9,

            cellPadding: 3,

            valign: 'middle'

          },

          headStyles: {

            fillColor: [
              17,
              90,
              138
            ],

            textColor: 255,

            fontStyle: 'bold'

          },

          columnStyles: {

            0: {
              cellWidth: 48
            }

          },

          margin: {

            left: 14,

            right: 14,

            bottom: 14

          }

        }

      );


      pdf.save(
        `escala-midia-${this.mesSelecionado}.pdf`
      );


      this.snackbar.success(
        'Escala gerada com sucesso.'
      );


    } catch {

      this.snackbar.error(
        'Não foi possível gerar o PDF da escala.'
      );

    } finally {

      this.gerandoPdf = false;

    }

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


  voltar(): void {

    void this.router.navigate([
      '/midia/lideranca/escala'
    ]);

  }

}