import {
  Injectable,
  inject
} from '@angular/core';

import {
  HttpClient,
  HttpParams
} from '@angular/common/http';

import {
  Observable
} from 'rxjs';

import {
  environment
} from '../../../environments/environment';


export type MinisterioDisponibilidade =
  | 'Louvor'
  | 'Midia';


export interface DataDisponivel {

  _id: string;

  data: string;

  tipo: string;

  nome_evento: string | null;

  escala_criada: boolean;

}


export interface DisponibilidadeItem {

  data_id: string;

  data: string;

  disponivel: boolean;

}


export interface DisponibilidadeIntegrante {

  _id: string;

  integrante_id: string;

  integrante_nome: string;

  ministerio:
    MinisterioDisponibilidade;

  disponibilidades:
    DisponibilidadeItem[];

  data_preenchimento:
    string | null;

}


export interface IntegranteDisponivel {

  integrante_id: string;

  integrante_nome: string;

}


export type StatusPreenchimento =
  | 'preenchido'
  | 'parcial'
  | 'nao_preencheu';


export interface PreenchimentoDisponibilidade {

  integrante_id: string;

  nome: string;

  preencheu: boolean;

  status:
    StatusPreenchimento;

  datas_preenchidas: number;

  total_datas: number;

}


export interface DisponibilidadeLimitada {

  nome: string;

  datas: string[];

}


export interface IntegranteNaoEscalado {

  integrante_id: string;

  nome: string;

  datas: string[];

}


export interface DatasDisponiveisResponse {

  success: boolean;

  data:
    DataDisponivel[];

  message?: string;

}


export interface DisponibilidadeResponse {

  success: boolean;

  data:
    DisponibilidadeIntegrante | null;

  message?: string;

}


export interface IntegrantesDisponiveisResponse {

  success: boolean;

  data:
    IntegranteDisponivel[];

  total: number;

  message?: string;

}


export interface PreenchimentoResponse {

  success: boolean;

  data:
    PreenchimentoDisponibilidade[];

  total?: number;

  message?: string;

}


export interface DisponibilidadesLimitadasResponse {

  success: boolean;

  data:
    DisponibilidadeLimitada[];

  total?: number;

  message?: string;

}


export interface IntegrantesNaoEscaladosResponse {

  success: boolean;

  data:
    IntegranteNaoEscalado[];

  total: number;

  message?: string;

}


export interface SalvarDisponibilidadeRequest {

  integrante_id: string;

  integrante_nome: string;

  ministerio:
    MinisterioDisponibilidade;

  disponibilidades:
    DisponibilidadeItem[];

}


export interface DisponibilidadesResponse {

  success: boolean;

  data:
    DisponibilidadeIntegrante[];

  total: number;

  message?: string;

}


export interface AlterarDisponibilidadeLiderancaRequest {

  integrante_id: string;

  ministerio:
    MinisterioDisponibilidade;

  data_id: string;

  disponivel: boolean;

}


@Injectable({
  providedIn: 'root'
})
export class DisponibilidadesService {

  private readonly http =
    inject(HttpClient);


  private readonly apiUrl =
    `${environment.apiUrl}/api/disponibilidades`;


  listarDatasDisponiveis(
    ministerio:
      MinisterioDisponibilidade
  ): Observable<DatasDisponiveisResponse> {

    const params =
      new HttpParams()
        .set(
          'ministerio',
          ministerio
        );


    return this.http
      .get<DatasDisponiveisResponse>(
        `${this.apiUrl}/datas-disponiveis`,
        {
          params
        }
      );

  }


  salvar(
    dados:
      SalvarDisponibilidadeRequest
  ): Observable<DisponibilidadeResponse> {

    return this.http
      .post<DisponibilidadeResponse>(
        this.apiUrl,
        dados
      );

  }


  buscarPorIntegrante(
    integranteId: string,
    ministerio:
      MinisterioDisponibilidade
  ): Observable<DisponibilidadeResponse> {

    const params =
      new HttpParams()
        .set(
          'ministerio',
          ministerio
        );


    return this.http
      .get<DisponibilidadeResponse>(
        `${this.apiUrl}/integrante/${integranteId}`,
        {
          params
        }
      );

  }


  listarDisponiveisPorData(
    dataId: string,
    ministerio:
      MinisterioDisponibilidade
  ): Observable<IntegrantesDisponiveisResponse> {

    const params =
      new HttpParams()
        .set(
          'ministerio',
          ministerio
        );


    return this.http
      .get<IntegrantesDisponiveisResponse>(
        `${this.apiUrl}/data/${dataId}/disponiveis`,
        {
          params
        }
      );

  }


  visualizarPreenchimento(
    ministerio:
      MinisterioDisponibilidade,
    mes?: string
  ): Observable<PreenchimentoResponse> {

    let params =
      new HttpParams()
        .set(
          'ministerio',
          ministerio
        );


    if (
      mes
    ) {

      params =
        params.set(
          'mes',
          mes
        );

    }


    return this.http
      .get<PreenchimentoResponse>(
        `${this.apiUrl}/preenchimento`,
        {
          params
        }
      );

  }


  listarLimitadas(
    ministerio:
      MinisterioDisponibilidade,
    mes?: string
  ): Observable<DisponibilidadesLimitadasResponse> {

    let params =
      new HttpParams()
        .set(
          'ministerio',
          ministerio
        );


    if (
      mes
    ) {

      params =
        params.set(
          'mes',
          mes
        );

    }


    return this.http
      .get<DisponibilidadesLimitadasResponse>(
        `${this.apiUrl}/limitadas`,
        {
          params
        }
      );

  }


  listar(
    ministerio:
      MinisterioDisponibilidade
  ): Observable<DisponibilidadesResponse> {

    const params =
      new HttpParams()
        .set(
          'ministerio',
          ministerio
        );


    return this.http
      .get<DisponibilidadesResponse>(
        this.apiUrl,
        {
          params
        }
      );

  }


  listarNaoEscaladosMes(
    ministerio:
      MinisterioDisponibilidade,
    mes?: string
  ): Observable<IntegrantesNaoEscaladosResponse> {

    let params =
      new HttpParams()
        .set(
          'ministerio',
          ministerio
        );


    if (
      mes
    ) {

      params =
        params.set(
          'mes',
          mes
        );

    }


    return this.http
      .get<IntegrantesNaoEscaladosResponse>(
        `${this.apiUrl}/nao-escalados-mes`,
        {
          params
        }
      );

  }


  alterarPelaLideranca(
    dados:
      AlterarDisponibilidadeLiderancaRequest
  ): Observable<DisponibilidadeResponse> {

    return this.http
      .put<DisponibilidadeResponse>(
        `${this.apiUrl}/lideranca`,
        dados
      );

  }

}