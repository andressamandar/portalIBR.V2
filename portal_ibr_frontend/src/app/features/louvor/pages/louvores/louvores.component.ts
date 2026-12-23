import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';

import {
  AuthService
} from '../../../../core/services/auth.service';

import {
  SelectionCardComponent
} from '../../../../shared/components/ui/selection-card/selection-card.component';

import {
  PortalButtonComponent
} from '../../../../shared/components/ui/portal-button/portal-button.component';


@Component({
  selector: 'app-louvores',

  standalone: true,

  imports: [
    SelectionCardComponent,
    PortalButtonComponent
  ],

  templateUrl: './louvores.component.html',

  styleUrl: './louvores.component.scss'
})
export class LouvoresComponent {

  private readonly router =
    inject(Router);

  private readonly authService =
    inject(AuthService);


  get ehLiderancaLouvor(): boolean {

    const usuario =
      this.authService.obterUsuario();

    return usuario?.perfil ===
      'lideranca_louvor';

  }


  get ehIntegranteLouvor(): boolean {

    const usuario =
      this.authService.obterUsuario();

    return usuario?.perfil ===
      'integrante_louvor';

  }


  selecionarOpcao(
    opcao:
      | 'gerenciar'
      | 'escalar'
      | 'por-escala'
      | 'playlist'
  ): void {

    if (
      opcao === 'gerenciar'
      && this.ehLiderancaLouvor
    ) {

      void this.router.navigate([
        '/louvor/lideranca/louvores/gerenciar'
      ]);

      return;

    }


    if (
      opcao === 'escalar'
      && this.ehLiderancaLouvor
    ) {

      void this.router.navigate([
        '/louvor/lideranca/louvores/escalar'
      ]);

      return;

    }


    if (
      opcao === 'por-escala'
      && this.ehIntegranteLouvor
    ) {

      void this.router.navigate([
        '/louvor/integrante/louvores/escala'
      ]);

      return;

    }


    if (
      opcao === 'playlist'
      && this.ehIntegranteLouvor
    ) {

      void this.router.navigate([
        '/louvor/integrante/louvores/playlist'
      ]);

      return;

    }

  }


  voltar(): void {

    if (this.ehLiderancaLouvor) {

      void this.router.navigate([
        '/louvor/lideranca'
      ]);

      return;

    }


    void this.router.navigate([
      '/louvor/integrante'
    ]);

  }

}