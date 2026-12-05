// @vitest-environment node
import { createHash, createSign, createVerify, generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  dhEmiDeAgora,
  dpsAssinada,
  idDaDps,
  infDpsCanonico,
  notaConfere,
  notaDoXml,
  textoDoEmissor,
  tomadorDaFatura,
  type DadosDaNota,
  type Tomador,
} from './dps-de-exportacao';

// ============================================================================
// A DPS da nota de exportação (#566)
// ============================================================================
// O que estes testes protegem: os campos que a Contabilizei definiu (um erro
// aqui é imposto cobrado a mais ou nota recusada), a assinatura (nota sem
// assinatura válida não sai) e a regra que impede nota em dobro.
// ============================================================================

const TOMADOR: Tomador = {
  nome: 'Cliente de Teste',
  pais: 'CO',
  codigoPostal: '110111',
  cidade: 'Bogotá',
  estado: 'Bogotá D.C.',
  linha1: 'Calle 100 # 10-20',
  linha2: 'Chicó',
};

const nota = (over: Partial<DadosDaNota> = {}): DadosDaNota => ({
  ambiente: 'homologacao',
  cnpj: '12345678000190',
  serie: '10',
  numeroDps: 7,
  dhEmi: '2027-01-10T10:00:00-03:00',
  competencia: '2027-01-10',
  valorEmReais: 73.64,
  valorOriginal: 42900,
  descricao: 'Assinatura mensal Smart Betting',
  tomador: TOMADOR,
  ...over,
});

describe('o identificador da DPS', () => {
  it('é DPS + município + 2 (CNPJ) + CNPJ + série(5) + número(15)', () => {
    const id = idDaDps('12345678000190', '10', 7);
    expect(id).toBe('DPS4113700' + '2' + '12345678000190' + '00010' + '000000000000007');
    expect(id).toMatch(/^DPS[0-9]{7}(1[0-9]{14}|2[0-9A-Z]{14})[0-9]{20}$/);
  });

  it('recusa número que não é inteiro positivo', () => {
    expect(() => idDaDps('12345678000190', '10', 0)).toThrow();
    expect(() => idDaDps('123', '10', 1)).toThrow();
  });
});

describe('os campos da exportação', () => {
  const xml = infDpsCanonico(nota()).canonico;

  it('ISS de exportação, com a Colômbia como país do resultado', () => {
    expect(xml).toContain('<tribISSQN>3</tribISSQN><cPaisResult>CO</cPaisResult><tpRetISSQN>1</tpRetISSQN>');
  });

  it('serviço 01.09.02 e Simples de 10,67% (o Emissor recusa indTotTrib para ME/EPP)', () => {
    expect(xml).toContain('<cTribNac>010902</cTribNac>');
    expect(xml).toContain('<totTrib><pTotTribSN>10.67</pTotTribSN></totTrib>');
    expect(xml).not.toContain('indTotTrib');
  });

  it('⚠️ o valor da nota é o bruto em reais; o peso vai só como informação', () => {
    expect(xml).toContain('<vServ>73.64</vServ>');
    expect(xml).toContain('<tpMoeda>720</tpMoeda><vFatura>42900.00</vFatura>');
  });

  it('transfronteiriço, sem vínculo e sem mecanismo de apoio', () => {
    expect(xml).toContain(
      '<mdPrestacao>1</mdPrestacao><vincPrest>0</vincPrest><tpMoeda>720</tpMoeda><vFatura>42900.00</vFatura>' +
        '<mecAFComexP>01</mecAFComexP><mecAFComexT>01</mecAFComexT><movTempBens>1</movTempBens><mdic>0</mdic>',
    );
  });

  it('tomador sem NIF, com nome e endereço no exterior', () => {
    expect(xml).toContain('<toma><cNaoNIF>2</cNaoNIF><xNome>Cliente de Teste</xNome>');
    expect(xml).toContain('<endExt><cPais>CO</cPais><cEndPost>110111</cEndPost><xCidade>Bogotá</xCidade>');
    expect(xml).toContain('<xLgr>Calle 100 # 10-20</xLgr><nro>S/N</nro><xBairro>Chicó</xBairro>');
  });

  it('prestador do Simples (ME/EPP), sem regime especial', () => {
    expect(xml).toContain('<regTrib><opSimpNac>3</opSimpNac><regApTribSN>1</regApTribSN><regEspTrib>0</regEspTrib></regTrib>');
  });

  it('o ambiente vem da configuração: homologação é 2, produção é 1', () => {
    expect(xml).toContain('<tpAmb>2</tpAmb>');
    expect(infDpsCanonico(nota({ ambiente: 'producao' })).canonico).toContain('<tpAmb>1</tpAmb>');
  });

  it('endereço que o cliente não preencheu vira N/A, porque o leiaute exige o campo', () => {
    const x = infDpsCanonico(
      nota({ tomador: { ...TOMADOR, codigoPostal: null, linha2: null, estado: null, cidade: null } }),
    ).canonico;
    expect(x).toContain('<cEndPost>N/A</cEndPost><xCidade>N/A</xCidade><xEstProvReg>N/A</xEstProvReg>');
    expect(x).toContain('<xBairro>N/A</xBairro>');
  });

  it('a ordem dos elementos segue o leiaute', () => {
    const ordem = ['tpAmb', 'dhEmi', 'verAplic', 'serie', 'nDPS', 'dCompet', 'tpEmit', 'finNFSe', 'cLocEmi', 'prest', 'toma', 'indDest', 'serv', 'valores'];
    const posicoes = ordem.map((t) => xml.indexOf(`<${t}>`));
    expect(posicoes.every((p) => p >= 0)).toBe(true);
    expect([...posicoes].sort((a, b) => a - b)).toEqual(posicoes);
  });

  it('escapa o que o XML não aceita no texto', () => {
    const x = infDpsCanonico(nota({ tomador: { ...TOMADOR, nome: 'A & B <Ltda>' } })).canonico;
    expect(x).toContain('<xNome>A &amp; B &lt;Ltda&gt;</xNome>');
  });
});

describe('o texto que o Emissor aceita', () => {
  it('mantém acento do Latin-1 e tira o que está fora dele', () => {
    expect(textoDoEmissor('Bogotá', 60)).toBe('Bogotá');
    expect(textoDoEmissor('Šibenik', 60)).toBe('Sibenik');
    expect(textoDoEmissor('Plano € 10', 60)).toBe('Plano 10');
  });

  it('sem quebra de linha e sem espaço nas pontas', () => {
    expect(textoDoEmissor('  Calle 1\n  apto 2 ', 60)).toBe('Calle 1 apto 2');
  });

  it('corta no tamanho do campo', () => {
    expect(textoDoEmissor('x'.repeat(70), 60)).toHaveLength(60);
  });
});

describe('o tomador vem da fatura do Stripe', () => {
  it('nome e endereço da fatura', () => {
    const t = tomadorDaFatura({
      customer_name: 'Cliente',
      customer_address: { country: 'co', city: 'Medellín', line1: 'Cra 43A', postal_code: '050021' },
    });
    expect(t).toMatchObject({ nome: 'Cliente', pais: 'CO', cidade: 'Medellín' });
  });

  it('sem nome ou sem país não há nota automática', () => {
    expect(tomadorDaFatura({ customer_name: '', customer_address: { country: 'CO' } })).toEqual({
      recusa: 'fatura sem nome do cliente',
    });
    expect(tomadorDaFatura({ customer_name: 'X', customer_address: null })).toEqual({
      recusa: 'fatura sem pais do cliente',
    });
  });

  it('⚠️ cliente no Brasil não é exportação', () => {
    expect(tomadorDaFatura({ customer_name: 'X', customer_address: { country: 'BR' } })).toHaveProperty('recusa');
  });
});

describe('a assinatura', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const cripto = {
    resumo: (t: string) => createHash('sha256').update(t, 'utf8').digest('base64'),
    assinar: (t: string) => createSign('sha256').update(t, 'utf8').sign(privateKey, 'base64'),
    certificadoBase64: 'CERT',
  };
  const { id, xml } = dpsAssinada(nota(), cripto);

  it('o resumo é do infDPS canônico, com o namespace herdado', () => {
    const esperado = cripto.resumo(infDpsCanonico(nota()).canonico);
    expect(xml).toContain(`<DigestValue>${esperado}</DigestValue>`);
    expect(xml).toContain(`<Reference URI="#${id}">`);
  });

  it('a assinatura confere com o SignedInfo canônico', () => {
    const signedInfo = xml.match(/<SignedInfo>[\s\S]*<\/SignedInfo>/)![0];
    const canonico = signedInfo.replace('<SignedInfo>', '<SignedInfo xmlns="http://www.w3.org/2000/09/xmldsig#">');
    const valor = xml.match(/<SignatureValue>([^<]+)<\/SignatureValue>/)![1];
    expect(createVerify('sha256').update(canonico, 'utf8').verify(publicKey, valor, 'base64')).toBe(true);
  });

  it('o documento tem o DPS com namespace e versão, e a assinatura depois do infDPS', () => {
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?><DPS xmlns="http:\/\/www\.sped\.fazenda\.gov\.br\/nfse" versao="1\.01"><infDPS Id="/);
    expect(xml.indexOf('</infDPS><Signature')).toBeGreaterThan(0);
  });
});

describe('a nota que voltou', () => {
  const CHAVE = '4'.repeat(50);
  const devolvida = (valor = '73.64', nome = 'Cliente de Teste') =>
    `<NFSe><infNFSe Id="NFS${CHAVE}"><nNFSe>12</nNFSe><dhProc>2027-01-10T10:01:00-03:00</dhProc>` +
    `<emit><xNome>LAMJAV</xNome></emit><DPS><infDPS><toma><cNaoNIF>2</cNaoNIF><xNome>${nome}</xNome></toma>` +
    `<valores><vServPrest><vServ>${valor}</vServ></vServPrest></valores></infDPS></DPS></infNFSe></NFSe>`;

  it('lê número, chave e dia da emissão', () => {
    expect(notaDoXml(devolvida())).toMatchObject({ numero: '12', chave: CHAVE, emitidaEm: '2027-01-10' });
  });

  it('o nome lido é o do tomador, e não o do emitente', () => {
    expect(notaDoXml(devolvida()).nomeDoTomador).toBe('Cliente de Teste');
  });

  it('⚠️ nota achada pelo identificador só vale se valor e tomador baterem', () => {
    expect(notaConfere(notaDoXml(devolvida()), nota())).toBe(true);
    expect(notaConfere(notaDoXml(devolvida('10.00')), nota())).toBe(false);
    expect(notaConfere(notaDoXml(devolvida('73.64', 'Outra Pessoa')), nota())).toBe(false);
  });
});

describe('a hora da emissão', () => {
  it('é de Brasília, um minuto atrás', () => {
    expect(dhEmiDeAgora(new Date('2027-01-10T13:00:00Z'))).toBe('2027-01-10T09:59:00-03:00');
  });
});
