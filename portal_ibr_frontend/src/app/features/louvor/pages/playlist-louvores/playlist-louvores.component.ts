import {
  Component,
  inject,
  OnInit
} from '@angular/core';

import { FormsModule } from '@angular/forms';

import { Router } from '@angular/router';

import {
  DomSanitizer,
  SafeResourceUrl
} from '@angular/platform-browser';

import {
  Louvor,
  LouvoresService
} from '../../../../core/services/louvores.service';

import {
  PortalSnackbarService
} from '../../../../core/services/portal-snackbar.service';

import {
  PortalButtonComponent
} from '../../../../shared/components/ui/portal-button/portal-button.component';

import {
  PortalLoadingComponent
} from '../../../../shared/components/ui/portal-loading/portal-loading.component';


interface LouvorPlaylist extends Louvor {

  videoId: string | null;

  thumbnailUrl: string | null;

  videoUrl: SafeResourceUrl | null;

  linkSeguro: string | null;

}


@Component({
  selector: 'app-playlist-louvores',

  standalone: true,

  imports: [
    FormsModule,
    PortalButtonComponent,
    PortalLoadingComponent
  ],

  templateUrl: './playlist-louvores.component.html',

  styleUrl: './playlist-louvores.component.scss'
})
export class PlaylistLouvoresComponent
  implements OnInit {

  private readonly router =
    inject(Router);

  private readonly louvoresService =
    inject(LouvoresService);

  private readonly snackbar =
    inject(PortalSnackbarService);

  private readonly sanitizer =
    inject(DomSanitizer);


  carregando = false;

  erroCarregamento = false;

  louvores: LouvorPlaylist[] = [];

  pesquisa = '';

  agitadosAberto = false;

  calmosAberto = false;

  videoAtivoId: string | null = null;


  ngOnInit(): void {

    this.carregarLouvores();

  }


  get louvoresAgitados(): LouvorPlaylist[] {

    return this.filtrarLouvores(
      'Agitado'
    );

  }


  get louvoresCalmos(): LouvorPlaylist[] {

    return this.filtrarLouvores(
      'Calmo'
    );

  }


  get totalLouvores(): number {

    return this.louvores.length;

  }


  alternarAgitados(): void {

    this.agitadosAberto =
      !this.agitadosAberto;

    if (
      !this.agitadosAberto &&
      this.louvores.some(
        louvor =>
          louvor._id === this.videoAtivoId &&
          louvor.categoria === 'Agitado'
      )
    ) {

      this.videoAtivoId = null;

    }

  }


  alternarCalmos(): void {

    this.calmosAberto =
      !this.calmosAberto;

    if (
      !this.calmosAberto &&
      this.louvores.some(
        louvor =>
          louvor._id === this.videoAtivoId &&
          louvor.categoria === 'Calmo'
      )
    ) {

      this.videoAtivoId = null;

    }

  }


  pesquisar(valor: string): void {

    this.pesquisa = valor;

    this.videoAtivoId = null;

    if (valor.trim()) {

      this.agitadosAberto = true;

      this.calmosAberto = true;

    }

  }


  reproduzirVideo(
    louvor: LouvorPlaylist
  ): void {

    if (!louvor.videoUrl) {

      return;

    }

    this.videoAtivoId =
      louvor._id;

  }


  fecharVideo(): void {

    this.videoAtivoId = null;

  }


  private normalizar(
    valor: string
  ): string {

    return valor
      .trim()
      .toLocaleLowerCase('pt-BR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  }


  private filtrarLouvores(
    categoria: 'Agitado' | 'Calmo'
  ): LouvorPlaylist[] {

    const termo =
      this.normalizar(
        this.pesquisa
      );

    return this.louvores
      .filter(louvor =>

        louvor.categoria === categoria

        &&

        this.normalizar(
          louvor.louvor
        ).includes(termo)

      );

  }


  private obterLinkSeguro(
    link: string
  ): string | null {

    if (!link?.trim()) {

      return null;

    }

    try {

      const url =
        new URL(link.trim());

      if (
        url.protocol !== 'https:' &&
        url.protocol !== 'http:'
      ) {

        return null;

      }

      return url.href;

    } catch {

      return null;

    }

  }


  private extrairVideoId(
    link: string
  ): string | null {

    if (!link?.trim()) {

      return null;

    }

    try {

      const url =
        new URL(link.trim());

      const hostname =
        url.hostname.toLowerCase();

      let videoId: string | null =
        null;


      // Links encurtados do YouTube

      if (hostname === 'youtu.be') {

        videoId =
          url.pathname.split('/')[1]
          || null;

      }


      // Links tradicionais do YouTube

      else if (
        hostname === 'youtube.com' ||
        hostname === 'www.youtube.com' ||
        hostname === 'm.youtube.com' ||
        hostname === 'music.youtube.com' ||
        hostname === 'youtube-nocookie.com' ||
        hostname === 'www.youtube-nocookie.com'
      ) {

        if (url.pathname === '/watch') {

          videoId =
            url.searchParams.get('v');

        }

        else if (
          url.pathname.startsWith('/embed/') ||
          url.pathname.startsWith('/shorts/') ||
          url.pathname.startsWith('/live/')
        ) {

          videoId =
            url.pathname.split('/')[2]
            || null;

        }

      }


      if (
        videoId &&
        /^[a-zA-Z0-9_-]{11}$/.test(videoId)
      ) {

        return videoId;

      }

      return null;

    } catch {

      return null;

    }

  }


  private prepararLouvor(
    louvor: Louvor
  ): LouvorPlaylist {

    const linkSeguro =
      this.obterLinkSeguro(
        louvor.link
      );

    const videoId =
      linkSeguro
        ? this.extrairVideoId(linkSeguro)
        : null;


    const thumbnailUrl =
      videoId

        ? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`

        : null;


    const videoUrl =
      videoId

        ? this.sanitizer
            .bypassSecurityTrustResourceUrl(

              `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`

            )

        : null;


    return {

      ...louvor,

      videoId,

      thumbnailUrl,

      videoUrl,

      linkSeguro

    };

  }


  carregarLouvores(): void {

    this.carregando = true;

    this.erroCarregamento = false;

    this.videoAtivoId = null;


    this.louvoresService
      .listar()
      .subscribe({

        next: response => {

          this.louvores =
            [...response.data]

              .sort(
                (a, b) =>
                  a.louvor.localeCompare(
                    b.louvor,
                    'pt-BR'
                  )
              )

              .map(
                louvor =>
                  this.prepararLouvor(louvor)
              );

          this.carregando = false;

        },


        error: erro => {

          this.carregando = false;

          this.erroCarregamento = true;

          this.snackbar.error(

            erro?.error?.message

            ??

            'Não foi possível carregar os louvores.'

          );

        }

      });

  }


  voltar(): void {

    this.videoAtivoId = null;

    void this.router.navigate([
      '/louvor/integrante/louvores'
    ]);

  }

}