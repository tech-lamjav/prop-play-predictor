/**
 * A DPS de uma NFS-e de exportação para a Colômbia (#566).
 *
 * A DPS (Declaração de Prestação de Serviço) é o XML que o Emissor Nacional
 * recebe e transforma em NFS-e. Este módulo só MONTA e ASSINA o XML: não lê
 * certificado, não acessa rede. A criptografia entra por parâmetro, para o
 * mesmo código rodar no script local e nos testes.
 *
 * ============================================================================
 * Os campos da exportação (Contabilizei, 03/12/2026; testados na produção
 * restrita no mesmo dia)
 * ============================================================================
 * - tribISSQN 3 (exportação) e cPaisResult CO: a Colômbia é onde o resultado
 *   do serviço é usufruído, e é isso que dá a isenção de ISS.
 * - mdPrestacao 1 (transfronteiriço), vincPrest 0 (sem vínculo), mecanismos de
 *   apoio 01 (nenhum) para o prestador e o tomador.
 * - cTribNac 010902: disponibilização de conteúdo pela internet.
 * - Valor da nota: o BRUTO em reais que o Stripe converteu. O valor em peso vai
 *   só como informação, em vFatura com tpMoeda 720 (peso colombiano na tabela
 *   de moedas do Banco Central).
 * - totTrib: ME/EPP do Simples TEM de informar pTotTribSN (o Emissor recusa
 *   indTotTrib com o erro E0712). 10,67% é a alíquota do Anexo V sem PIS,
 *   COFINS e ISS.
 * - Tomador sem NIF: cNaoNIF 2. Nome e endereço são obrigatórios.
 * ============================================================================
 */

export const NS_NFSE = 'http://www.sped.fazenda.gov.br/nfse';
const NS_DSIG = 'http://www.w3.org/2000/09/xmldsig#';
const C14N = 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315';

/** Londrina, no código do IBGE. */
export const LONDRINA = '4113700';
export const CTRIB_NAC_EXPORTACAO = '010902';
export const MOEDA_BACEN_PESO_COLOMBIANO = '720';
export const ALIQUOTA_SIMPLES_EXPORTACAO = '10.67';

export type Ambiente = 'producao' | 'homologacao';

export interface Tomador {
  nome: string;
  /** ISO 3166 de duas letras. */
  pais: string;
  codigoPostal: string | null;
  cidade: string | null;
  estado: string | null;
  linha1: string | null;
  linha2: string | null;
}

export interface DadosDaNota {
  ambiente: Ambiente;
  cnpj: string;
  serie: string;
  numeroDps: number;
  /** `YYYY-MM-DDThh:mm:ss-03:00`. */
  dhEmi: string;
  /** `YYYY-MM-DD`: o dia do pagamento. */
  competencia: string;
  valorEmReais: number;
  valorOriginal: number;
  descricao: string;
  tomador: Tomador;
}

export interface Criptografia {
  /** SHA-256 do texto, em base64. */
  resumo: (texto: string) => string;
  /** Assinatura RSA-SHA256 do texto com a chave do certificado, em base64. */
  assinar: (texto: string) => string;
  /** O certificado do titular, em base64 (DER), sem cabeçalho PEM. */
  certificadoBase64: string;
}

// ----------------------------------------------------------------------------
// Texto
// ----------------------------------------------------------------------------

/**
 * Texto que o Emissor aceita: o tipo TSString vai de "!" a "ÿ" (Latin-1), sem
 * quebra de linha, sem espaço nas pontas. Letra fora disso perde o acento
 * (ł → l); o que não tem letra-base vira espaço.
 */
export function textoDoEmissor(valor: string | null | undefined, max: number): string {
  const limpo = (valor ?? '')
    .normalize('NFC')
    .split('')
    .map((c) => {
      if (c.charCodeAt(0) <= 0xff) return c;
      const base = c.normalize('NFD').replace(/[̀-ͯ]/g, '');
      return base.length === 1 && base.charCodeAt(0) <= 0xff ? base : ' ';
    })
    .join('')
    // Caractere de controle (quebra de linha, tabulação) vira espaço.
    .split('')
    .map((c) => (c.charCodeAt(0) < 0x20 || (c.charCodeAt(0) >= 0x7f && c.charCodeAt(0) <= 0x9f) ? ' ' : c))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  return limpo.slice(0, max).trim();
}

function esc(valor: string): string {
  return valor.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Um elemento já na forma canônica (C14N inclusiva): sem tag vazia
 * auto-fechada e sem espaço entre elementos. Montar o XML direto canônico
 * dispensa uma biblioteca de canonicalização: o texto assinado é o mesmo que
 * vai no envio.
 */
function el(nome: string, filhos: string | Array<string | null>, attrs = ''): string {
  const corpo = Array.isArray(filhos) ? filhos.filter((f) => f !== null).join('') : esc(filhos);
  return `<${nome}${attrs}>${corpo}</${nome}>`;
}

function emDecimal(valor: number): string {
  if (!(valor > 0)) throw new Error(`valor invalido: ${valor}`);
  return valor.toFixed(2);
}

// ----------------------------------------------------------------------------
// Tomador
// ----------------------------------------------------------------------------

export interface FaturaDoStripe {
  customer_name?: string | null;
  customer_address?: {
    line1?: string | null;
    line2?: string | null;
    city?: string | null;
    state?: string | null;
    postal_code?: string | null;
    country?: string | null;
  } | null;
}

/**
 * O tomador a partir da fatura do Stripe: o checkout da Colômbia exige nome e
 * endereço (#568).
 *
 * Devolve o motivo quando falta o que a nota exige. Sem nome ou sem país não há
 * nota automática: um sócio emite no portal.
 */
export function tomadorDaFatura(fatura: FaturaDoStripe): Tomador | { recusa: string } {
  const nome = textoDoEmissor(fatura.customer_name, 300);
  const end = fatura.customer_address ?? {};
  const pais = (end.country ?? '').toUpperCase();
  if (!nome) return { recusa: 'fatura sem nome do cliente' };
  if (!/^[A-Z]{2}$/.test(pais)) return { recusa: 'fatura sem pais do cliente' };
  if (pais === 'BR') return { recusa: 'cliente no Brasil nao e exportacao' };
  return {
    nome,
    pais,
    codigoPostal: end.postal_code ?? null,
    cidade: end.city ?? null,
    estado: end.state ?? null,
    linha1: end.line1 ?? null,
    linha2: end.line2 ?? null,
  };
}

/*
 * O endereço do Stripe não separa número nem bairro, e o leiaute exige os dois.
 * A rua vai inteira no logradouro (na Colômbia o número já vem nela: "Calle 100
 * # 10-20"), o número vai "S/N", e o bairro é a segunda linha ou "N/A".
 * Campo obrigatório que o cliente não preencheu também vai "N/A": o leiaute
 * pede ao menos um caractere.
 */
function enderecoDoTomador(t: Tomador): string {
  const ou = (v: string | null, max: number) => textoDoEmissor(v, max) || 'N/A';
  return el('end', [
    el('endExt', [
      el('cPais', t.pais),
      el('cEndPost', ou(t.codigoPostal, 11)),
      el('xCidade', ou(t.cidade, 60)),
      el('xEstProvReg', ou(t.estado ?? t.cidade, 60)),
    ]),
    el('xLgr', ou(t.linha1, 255)),
    el('nro', 'S/N'),
    el('xBairro', ou(t.linha2, 60)),
  ]);
}

// ----------------------------------------------------------------------------
// DPS
// ----------------------------------------------------------------------------

/**
 * O identificador da DPS: "DPS" + município (7) + tipo de inscrição (2 = CNPJ)
 * + CNPJ (14) + série (5) + número (15). É ele que o Emissor recusa repetir.
 */
export function idDaDps(cnpj: string, serie: string, numero: number): string {
  if (!/^\d{14}$/.test(cnpj)) throw new Error('CNPJ deve ter 14 digitos');
  if (!/^\d{1,5}$/.test(serie)) throw new Error('serie invalida');
  if (!Number.isInteger(numero) || numero < 1) throw new Error('numero da DPS invalido');
  return `DPS${LONDRINA}2${cnpj}${serie.padStart(5, '0')}${String(numero).padStart(15, '0')}`;
}

/** O `infDPS` canônico, com o namespace herdado do `DPS` declarado nele. */
export function infDpsCanonico(n: DadosDaNota): { id: string; canonico: string; semNamespace: string } {
  const id = idDaDps(n.cnpj, n.serie, n.numeroDps);
  const filhos = [
    el('tpAmb', n.ambiente === 'producao' ? '1' : '2'),
    el('dhEmi', n.dhEmi),
    el('verAplic', 'SmartBetting-1.0'),
    el('serie', String(Number(n.serie))),
    el('nDPS', String(n.numeroDps)),
    el('dCompet', n.competencia),
    el('tpEmit', '1'),
    el('finNFSe', '0'),
    el('cLocEmi', LONDRINA),
    el('prest', [
      el('CNPJ', n.cnpj),
      el('regTrib', [el('opSimpNac', '3'), el('regApTribSN', '1'), el('regEspTrib', '0')]),
    ]),
    el('toma', [el('cNaoNIF', '2'), el('xNome', textoDoEmissor(n.tomador.nome, 300)), enderecoDoTomador(n.tomador)]),
    el('indDest', '0'),
    el('serv', [
      el('locPrest', [el('cLocPrestacao', LONDRINA)]),
      el('cServ', [el('cTribNac', CTRIB_NAC_EXPORTACAO), el('xDescServ', textoDoEmissor(n.descricao, 2000))]),
      el('comExt', [
        el('mdPrestacao', '1'),
        el('vincPrest', '0'),
        el('tpMoeda', MOEDA_BACEN_PESO_COLOMBIANO),
        el('vFatura', emDecimal(n.valorOriginal)),
        el('mecAFComexP', '01'),
        el('mecAFComexT', '01'),
        el('movTempBens', '1'),
        el('mdic', '0'),
      ]),
    ]),
    el('valores', [
      el('vServPrest', [el('vServ', emDecimal(n.valorEmReais))]),
      el('trib', [
        el('tribMun', [el('tribISSQN', '3'), el('cPaisResult', n.tomador.pais), el('tpRetISSQN', '1')]),
        el('totTrib', [el('pTotTribSN', ALIQUOTA_SIMPLES_EXPORTACAO)]),
      ]),
    ]),
  ];
  return {
    id,
    canonico: el('infDPS', filhos, ` xmlns="${NS_NFSE}" Id="${id}"`),
    semNamespace: el('infDPS', filhos, ` Id="${id}"`),
  };
}

/**
 * A DPS assinada (XMLDSig envelopada, RSA-SHA256), pronta para gzip + base64.
 *
 * O resumo é do `infDPS` canônico, e a assinatura é do `SignedInfo` canônico —
 * os dois com o namespace que herdam no documento.
 */
export function dpsAssinada(n: DadosDaNota, cripto: Criptografia): { id: string; xml: string } {
  const { id, canonico, semNamespace } = infDpsCanonico(n);
  const signedInfoCorpo =
    `<CanonicalizationMethod Algorithm="${C14N}"></CanonicalizationMethod>` +
    `<SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"></SignatureMethod>` +
    `<Reference URI="#${id}"><Transforms>` +
    `<Transform Algorithm="${NS_DSIG}enveloped-signature"></Transform>` +
    `<Transform Algorithm="${C14N}"></Transform></Transforms>` +
    `<DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"></DigestMethod>` +
    `<DigestValue>${cripto.resumo(canonico)}</DigestValue></Reference>`;
  const assinatura = cripto.assinar(`<SignedInfo xmlns="${NS_DSIG}">${signedInfoCorpo}</SignedInfo>`);
  const signature =
    `<Signature xmlns="${NS_DSIG}"><SignedInfo>${signedInfoCorpo}</SignedInfo>` +
    `<SignatureValue>${assinatura}</SignatureValue>` +
    `<KeyInfo><X509Data><X509Certificate>${cripto.certificadoBase64}</X509Certificate></X509Data></KeyInfo>` +
    `</Signature>`;
  return {
    id,
    xml: `<?xml version="1.0" encoding="UTF-8"?><DPS xmlns="${NS_NFSE}" versao="1.01">${semNamespace}${signature}</DPS>`,
  };
}

// ----------------------------------------------------------------------------
// Resposta
// ----------------------------------------------------------------------------

export interface NotaEmitida {
  numero: string;
  chave: string;
  /** `YYYY-MM-DD` do processamento. */
  emitidaEm: string;
  valor: number;
  nomeDoTomador: string;
}

function campo(xml: string, nome: string): string | null {
  const m = xml.match(new RegExp(`<${nome}>([^<]*)</${nome}>`));
  return m ? m[1] : null;
}

/** O que importa da NFS-e que o Emissor devolveu. */
export function notaDoXml(xml: string): NotaEmitida {
  const chave = (xml.match(/<infNFSe[^>]*Id="NFS(\d{50})"/) || [])[1];
  const numero = campo(xml, 'nNFSe');
  const dhProc = campo(xml, 'dhProc');
  const valor = Number(campo(xml, 'vServ'));
  const nome = campo(xml.slice(xml.indexOf('<toma>')), 'xNome') ?? '';
  if (!chave || !numero || !dhProc) throw new Error('NFS-e sem chave, numero ou data');
  return { numero, chave, emitidaEm: dhProc.slice(0, 10), valor, nomeDoTomador: nome };
}

/**
 * ⚠️ A nota encontrada por identificador é mesmo a desta cobrança?
 *
 * Na volta de uma falha, o script consulta a DPS pelo identificador antes de
 * reenviar. Se a série estiver em uso por outro emissor (o portal, por
 * exemplo), o identificador pode ser de OUTRA nota — e gravá-la nesta cobrança
 * esconderia uma nota que nunca foi emitida. Valor e tomador precisam bater.
 */
export function notaConfere(nota: NotaEmitida, n: DadosDaNota): boolean {
  return (
    Math.abs(nota.valor - n.valorEmReais) < 0.005 &&
    nota.nomeDoTomador === esc(textoDoEmissor(n.tomador.nome, 300))
  );
}

// ----------------------------------------------------------------------------
// Data
// ----------------------------------------------------------------------------

/** Agora em Brasília, no formato do Emissor, um minuto atrás (relógio adiantado é recusa). */
export function dhEmiDeAgora(agora: Date = new Date()): string {
  const brasilia = new Date(agora.getTime() - 3 * 3600 * 1000 - 60 * 1000);
  return `${brasilia.toISOString().slice(0, 19)}-03:00`;
}
