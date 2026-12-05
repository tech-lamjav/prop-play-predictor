// Emite as NFS-e de exportação das vendas na Colômbia pelo Emissor Nacional (#566).
//
// Roda no computador de um sócio, uma vez por dia. O certificado A1 é lido em
// memória (openssl → PEM no stdout) e nunca vai para disco nem para a nuvem.
//
// Para cada cobrança em peso sem nota e sem estorno:
//   1. lê nome e endereço do cliente na fatura do Stripe;
//   2. reserva no banco o número da DPS (o mesmo número em toda nova tentativa);
//   3. se já existe nota com esse identificador, só a consulta; senão, envia;
//   4. grava número, chave e dia da nota na cobrança, e guarda o XML na pasta.
//
// Uso (Node 24 roda TypeScript direto):
//   node scripts/emitir-notas-colombia.ts --simular            monta e mostra, sem enviar nem gravar
//   node scripts/emitir-notas-colombia.ts --teste-homologacao  emite uma nota fictícia na produção restrita
//   node scripts/emitir-notas-colombia.ts                      emite de verdade (exige NFSE_AMBIENTE=producao)
//
// Variáveis (do ambiente, ou do .env.local da pasta atual):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, STRIPE_SECRET_KEY
//   NFSE_PFX          caminho do certificado A1 (.pfx)
//   NFSE_PFX_SENHA    senha do certificado (use o cofre; nunca no arquivo)
//   NFSE_AMBIENTE     producao | homologacao (padrão: homologacao)
//   NFSE_SERIE        série das DPS do script (padrão: 10; o portal usa outra)
//   NFSE_PASTA        onde guardar os XML (padrão: Documentos/NFS-e Colombia)

import { spawnSync } from 'node:child_process';
import { createHash, createPublicKey, createSign, X509Certificate } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { request } from 'node:https';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import {
  dhEmiDeAgora,
  dpsAssinada,
  notaConfere,
  notaDoXml,
  tomadorDaFatura,
  type Ambiente,
  type Criptografia,
  type DadosDaNota,
  type FaturaDoStripe,
  type NotaEmitida,
} from '../src/lib/nfse/dps-de-exportacao.ts';

const SEFIN: Record<Ambiente, string> = {
  producao: 'https://sefin.nfse.gov.br/SefinNacional',
  homologacao: 'https://sefin.producaorestrita.nfse.gov.br/SefinNacional',
};

// ----------------------------------------------------------------------------
// Configuração
// ----------------------------------------------------------------------------

function envLocal(): Record<string, string> {
  const arquivo = resolve('.env.local');
  if (!existsSync(arquivo)) return {};
  const out: Record<string, string> = {};
  for (const linha of readFileSync(arquivo, 'utf8').split(/\r?\n/)) {
    const m = linha.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].trim().replace(/^"|"$/g, '');
  }
  return out;
}

const LOCAL = envLocal();
function cfg(nome: string, padrao?: string): string {
  const v = process.env[nome] ?? LOCAL[nome] ?? padrao;
  if (v === undefined || v === '') throw new Error(`falta a variavel ${nome}`);
  return v;
}

const args = new Set(process.argv.slice(2));
const SIMULAR = args.has('--simular');
const TESTE = args.has('--teste-homologacao');
const AMBIENTE = (TESTE ? 'homologacao' : cfg('NFSE_AMBIENTE', 'homologacao')) as Ambiente;
const SERIE = cfg('NFSE_SERIE', '10');
const PASTA = cfg('NFSE_PASTA', join(homedir(), 'Documents', 'NFS-e Colombia'));

// ----------------------------------------------------------------------------
// Certificado
// ----------------------------------------------------------------------------

interface Certificado {
  chave: string;
  cadeia: string;
  cnpj: string;
  cripto: Criptografia;
}

/**
 * O A1 em memória. O PFX da certificadora usa o formato PKCS12 antigo, que o
 * Node 24 não abre; o openssl (o do Git, no Windows) converte para PEM na saída
 * padrão. A senha passa por variável de ambiente, nunca pela linha de comando.
 */
function lerCertificado(): Certificado {
  const pfx = cfg('NFSE_PFX');
  cfg('NFSE_PFX_SENHA');
  const r = spawnSync('openssl', ['pkcs12', '-legacy', '-in', pfx, '-nodes', '-passin', 'env:NFSE_PFX_SENHA'], {
    env: { ...process.env, NFSE_PFX_SENHA: process.env.NFSE_PFX_SENHA ?? LOCAL.NFSE_PFX_SENHA },
    encoding: 'utf8',
    maxBuffer: 1024 * 1024,
  });
  if (r.status !== 0) throw new Error('openssl nao abriu o certificado (senha ou caminho?)');
  const chave = (r.stdout.match(/-----BEGIN PRIVATE KEY-----[\s\S]+?-----END PRIVATE KEY-----/) || [])[0];
  const certs = r.stdout.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) || [];
  if (!chave || certs.length === 0) throw new Error('certificado sem chave privada');

  const spki = (k: ReturnType<typeof createPublicKey>) => k.export({ format: 'der', type: 'spki' }).toString('base64');
  const publica = spki(createPublicKey(chave));
  const titular = certs.find((c) => spki(new X509Certificate(c).publicKey) === publica);
  if (!titular) throw new Error('nenhum certificado da cadeia casa com a chave');
  const x509 = new X509Certificate(titular);
  const cnpj = (x509.subject.match(/:(\d{14})/) || [])[1];
  if (!cnpj) throw new Error('CNPJ nao encontrado no certificado');
  if (new Date(x509.validTo) < new Date()) throw new Error(`certificado vencido em ${x509.validTo}`);

  return {
    chave,
    cadeia: certs.join('\n'),
    cnpj,
    cripto: {
      resumo: (t) => createHash('sha256').update(t, 'utf8').digest('base64'),
      assinar: (t) => createSign('sha256').update(t, 'utf8').sign(chave, 'base64'),
      certificadoBase64: titular.replace(/-----[^-]+-----|\s/g, ''),
    },
  };
}

// ----------------------------------------------------------------------------
// Emissor Nacional
// ----------------------------------------------------------------------------

function sefin(cert: Certificado, metodo: 'GET' | 'POST', caminho: string, corpo?: unknown) {
  const dados = corpo === undefined ? undefined : JSON.stringify(corpo);
  return new Promise<{ status: number; json: Record<string, unknown> }>((ok, falha) => {
    const req = request(
      SEFIN[AMBIENTE] + caminho,
      {
        method: metodo,
        key: cert.chave,
        cert: cert.cadeia,
        timeout: 60_000,
        headers: {
          accept: 'application/json',
          ...(dados ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(dados) } : {}),
        },
      },
      (res) => {
        let texto = '';
        res.on('data', (c) => (texto += c));
        res.on('end', () => {
          let json: Record<string, unknown> = {};
          try {
            json = JSON.parse(texto);
          } catch {
            json = { texto: texto.slice(0, 500) };
          }
          ok({ status: res.statusCode ?? 0, json });
        });
      },
    );
    req.on('timeout', () => req.destroy(new Error('Emissor Nacional nao respondeu em 60s')));
    req.on('error', falha);
    req.end(dados);
  });
}

const xmlDe = (b64: unknown) => gunzipSync(Buffer.from(String(b64), 'base64')).toString('utf8');

/** A nota que já existe com este identificador de DPS, ou nulo. */
async function notaJaEmitida(cert: Certificado, idDps: string): Promise<{ nota: NotaEmitida; xml: string } | null> {
  const dps = await sefin(cert, 'GET', `/dps/${idDps.replace(/^DPS/, '')}`);
  if (dps.status === 404) return null;
  if (dps.status !== 200) throw new Error(`consulta da DPS falhou: HTTP ${dps.status} ${JSON.stringify(dps.json)}`);
  const r = await sefin(cert, 'GET', `/nfse/${dps.json.chaveAcesso}`);
  if (r.status !== 200) throw new Error(`consulta da NFS-e falhou: HTTP ${r.status} ${JSON.stringify(r.json)}`);
  const xml = xmlDe(r.json.nfseXmlGZipB64);
  return { nota: notaDoXml(xml), xml };
}

async function emitir(cert: Certificado, xmlDps: string): Promise<{ nota: NotaEmitida; xml: string }> {
  const r = await sefin(cert, 'POST', '/nfse', { dpsXmlGZipB64: gzipSync(Buffer.from(xmlDps, 'utf8')).toString('base64') });
  if (r.status !== 201) throw new Error(`Emissor recusou: HTTP ${r.status} ${JSON.stringify(r.json.erros ?? r.json)}`);
  const xml = xmlDe(r.json.nfseXmlGZipB64);
  return { nota: notaDoXml(xml), xml };
}

// ----------------------------------------------------------------------------
// Banco e Stripe
// ----------------------------------------------------------------------------

async function banco(caminho: string, corpo?: unknown): Promise<unknown> {
  const chave = cfg('SUPABASE_SERVICE_ROLE_KEY');
  const r = await fetch(`${cfg('SUPABASE_URL').replace(/\/$/, '')}/rest/v1/${caminho}`, {
    method: corpo === undefined ? 'GET' : 'POST',
    headers: { apikey: chave, authorization: `Bearer ${chave}`, 'content-type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`banco: HTTP ${r.status} ${texto.slice(0, 300)}`);
  return texto ? JSON.parse(texto) : null;
}

interface Pendente {
  id: string;
  pago_em: string;
  valor: number | string;
  valor_original: number | string;
  stripe_invoice_id: string | null;
  nota_dps: number | null;
}

async function pendentes(): Promise<Pendente[]> {
  return (await banco(
    'crm_pagamento?select=id,pago_em,valor,valor_original,stripe_invoice_id,nota_dps' +
      '&moeda=neq.BRL&nota_numero=is.null&estornado_em=is.null&order=pago_em.asc',
  )) as Pendente[];
}

async function fatura(id: string): Promise<FaturaDoStripe & { number?: string | null }> {
  const r = await fetch(`https://api.stripe.com/v1/invoices/${id}`, {
    headers: { authorization: `Bearer ${cfg('STRIPE_SECRET_KEY')}` },
  });
  if (!r.ok) throw new Error(`Stripe: HTTP ${r.status} na fatura ${id}`);
  return r.json();
}

function guardar(mes: string, nome: string, xml: string): string {
  const pasta = join(PASTA, mes);
  mkdirSync(pasta, { recursive: true });
  const arquivo = join(pasta, nome);
  writeFileSync(arquivo, xml);
  return arquivo;
}

// ----------------------------------------------------------------------------
// Fluxos
// ----------------------------------------------------------------------------

const descricao = (numeroDaFatura: string | null | undefined) =>
  'Assinatura de acesso a plataforma Smart Betting de analise estatistica de mercados esportivos' +
  (numeroDaFatura ? ` - fatura ${numeroDaFatura}` : '');

/** Uma nota fictícia na produção restrita: confere certificado, assinatura e leiaute. */
async function testeHomologacao(cert: Certificado) {
  const n: DadosDaNota = {
    ambiente: 'homologacao',
    cnpj: cert.cnpj,
    serie: SERIE,
    numeroDps: Math.floor(Date.now() / 1000) % 1_000_000_000,
    dhEmi: dhEmiDeAgora(),
    competencia: dhEmiDeAgora().slice(0, 10),
    valorEmReais: 50,
    valorOriginal: 42900,
    descricao: descricao('TESTE'),
    tomador: {
      nome: 'CLIENTE DE TESTE HOMOLOGACAO',
      pais: 'CO',
      codigoPostal: '110111',
      cidade: 'Bogota',
      estado: 'Bogota D.C.',
      linha1: 'Calle 100 # 10-20',
      linha2: null,
    },
  };
  const { id, xml } = dpsAssinada(n, cert.cripto);
  const { nota } = await emitir(cert, xml);
  console.log(`OK: nota ${nota.numero} autorizada na producao restrita (DPS ${id}).`);
}

async function rodar(cert: Certificado) {
  if (!SIMULAR && AMBIENTE !== 'producao') {
    throw new Error(
      'emissao real exige NFSE_AMBIENTE=producao. Para testar, use --simular ou --teste-homologacao ' +
        '(uma nota de homologacao gravada no banco de producao seria uma nota que nao existe).',
    );
  }

  const lista = await pendentes();
  console.log(`${lista.length} cobranca(s) sem nota.`);
  let emitidas = 0;
  let falhas = 0;

  for (const p of lista) {
    const rotulo = `${p.pago_em} ${p.id.slice(0, 8)}`;
    try {
      if (!p.stripe_invoice_id) throw new Error('sem fatura do Stripe: emitir no portal');
      const f = await fatura(p.stripe_invoice_id);
      const tomador = tomadorDaFatura(f);
      if ('recusa' in tomador) throw new Error(`${tomador.recusa}: emitir no portal`);

      const base: Omit<DadosDaNota, 'numeroDps'> = {
        ambiente: AMBIENTE,
        cnpj: cert.cnpj,
        serie: SERIE,
        dhEmi: dhEmiDeAgora(),
        competencia: p.pago_em.slice(0, 10),
        valorEmReais: Number(p.valor),
        valorOriginal: Number(p.valor_original),
        descricao: descricao(f.number),
        tomador,
      };

      if (SIMULAR) {
        const { id } = dpsAssinada({ ...base, numeroDps: p.nota_dps ?? 1 }, cert.cripto);
        console.log(`[simulacao] ${rotulo}: R$ ${base.valorEmReais.toFixed(2)} para ${tomador.pais}, DPS ${id}`);
        continue;
      }

      const numeroDps = Number(await banco('rpc/crm_reservar_dps', { p_pagamento_id: p.id }));
      const dados: DadosDaNota = { ...base, numeroDps };
      const { id, xml } = dpsAssinada(dados, cert.cripto);

      // Uma tentativa anterior pode ter emitido e caído antes de gravar.
      let resultado = await notaJaEmitida(cert, id);
      if (resultado && !notaConfere(resultado.nota, dados)) {
        throw new Error(`a DPS ${id} ja tem nota de OUTRA operacao: conferir a serie ${SERIE} no portal`);
      }
      resultado ??= await emitir(cert, xml);

      await banco('rpc/crm_registrar_nota_emitida', {
        p_pagamento_id: p.id,
        p_numero: resultado.nota.numero,
        p_chave: resultado.nota.chave,
        p_emitida_em: resultado.nota.emitidaEm,
      });
      const arquivo = guardar(resultado.nota.emitidaEm.slice(0, 7), `NFSe-${resultado.nota.numero}.xml`, resultado.xml);
      console.log(`${rotulo}: nota ${resultado.nota.numero} emitida (R$ ${base.valorEmReais.toFixed(2)}) -> ${arquivo}`);
      emitidas++;
    } catch (e) {
      falhas++;
      console.error(`${rotulo}: ${(e as Error).message}`);
    }
  }

  console.log(`Fim: ${emitidas} emitida(s), ${falhas} com problema.`);
  if (falhas > 0) process.exitCode = 1;
}

async function main() {
  const cert = lerCertificado();
  console.log(`Emissor Nacional: ${AMBIENTE}${SIMULAR ? ' (simulacao)' : ''}, serie ${SERIE}.`);
  if (TESTE) await testeHomologacao(cert);
  else await rodar(cert);
}

main().catch((e) => {
  console.error(`ERRO: ${(e as Error).message}`);
  process.exitCode = 1;
});
